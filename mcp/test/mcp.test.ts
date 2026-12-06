import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import variant from '@jitl/quickjs-wasmfile-release-sync';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { writeResultsFile } from '../../src/hy3/write.ts';
import { readZip, writeZip } from '../../src/hy3/zip.ts';
import { mockDualMeet } from '../../test/mock/dual-meet.ts';
import { handle, type Env } from '../src/app.ts';
import { loadEngine, runCode } from '../src/sandbox.ts';
import type { Kv } from '../src/store.ts';

const { QuickJS } = await loadEngine(variant);
const ORIGIN = 'https://swimsync.test';

class MemoryKv implements Kv {
  values = new Map<string, Uint8Array>();
  async get(key: string) {
    const v = this.values.get(key);
    return v ? (v.slice().buffer as ArrayBuffer) : null;
  }
  async put(key: string, value: ArrayBuffer | Uint8Array) {
    this.values.set(key, new Uint8Array(value));
  }
}

let env: Env & { FILES: MemoryKv };
const fresh = () => (env = { FILES: new MemoryKv() });
fresh();

const request = (path: string, init?: RequestInit) => handle(new Request(`${ORIGIN}${path}`, init), env, QuickJS);
/** A form posted the way a browser does, saying how long it is. */
const postForm = async (path: string, form: FormData) => {
  const encoded = new Response(form);
  const body = await encoded.arrayBuffer();
  return request(path, { method: 'POST', body, headers: { 'Content-Type': encoded.headers.get('Content-Type')!, 'Content-Length': String(body.byteLength) } });
};
const rpc = async (method: string, params?: object) => {
  const res = await request('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return (await res.json()) as { result?: any; error?: { code: number; message: string } };
};
const run = async (code: string) => {
  const { result } = await rpc('tools/call', { name: 'swimsync', arguments: { code } });
  return { text: result.content[0].text as string, isError: result.isError as boolean };
};

const LINEUP = `MEET: Test Dual
DATE: 2026-11-20
POOL: Test Pool
COURSE: Y
TEAM: TEST | Test High School
STATE: IA
PROGRAM: iowa-girls-dual
SWIMMER: One, Ann | F | 9
SWIMMER: Two, Bea | F | 10
SWIMMER: Three, Cal | F | 11
SWIMMER: Four, Dee | F | 12
ENTRY: 7 | One, Ann | 30.42
RELAY: 1 | A | One, Ann / Two, Bea / Three, Cal / Four, Dee | 2:05.10
`;
const linkIn = (text: string) => /https:\/\/swimsync\.test\/[fu]\/[A-Za-z0-9_-]{24}/.exec(text)![0];

describe('the MCP endpoint', () => {
  it('says hello in the protocol version the client asked for', async () => {
    const { result } = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(result.protocolVersion).toBe('2025-06-18');
    expect(result.capabilities).toEqual({ tools: {} });
    expect((await rpc('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion).toBe('2025-11-25');
  });

  it('gives the package\'s version', async () => {
    const { version } = JSON.parse(readFileSync(join(import.meta.dirname, '../../package.json'), 'utf8'));
    expect((await rpc('initialize', {})).result.serverInfo.version).toBe(version);
  });

  it('is listed in the MCP Registry under the same version', () => {
    const { version } = JSON.parse(readFileSync(join(import.meta.dirname, '../../package.json'), 'utf8'));
    const listing = JSON.parse(readFileSync(join(import.meta.dirname, '../../server.json'), 'utf8'));
    expect(listing.version).toBe(version);
    expect(listing.remotes).toEqual([{ type: 'streamable-http', url: 'https://swimsync.me/mcp' }]);
  });

  it('lists one tool whose description fits in what a client reads', async () => {
    const { result } = await rpc('tools/list');
    expect(result.tools.map((t: { name: string }) => t.name)).toEqual(['swimsync']);
    expect(result.tools[0].description.length).toBeLessThan(2000);
    expect(result.tools[0].inputSchema.required).toEqual(['code']);
  });

  it('answers a notification with no body, and an unknown method with an error', async () => {
    const res = await request('/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) });
    expect(res.status).toBe(202);
    expect((await rpc('resources/list')).error?.code).toBe(-32601);
    expect((await rpc('tools/call', { name: 'other', arguments: {} })).error?.message).toContain('The only tool is swimsync');
    expect((await request('/mcp')).status).toBe(405);
  });

  it('refuses a batch of more than 10 messages', async () => {
    const batch = Array.from({ length: 11 }, (_, i) => ({ jsonrpc: '2.0', id: i, method: 'tools/list' }));
    const res = await request('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(batch) });
    expect(((await res.json()) as { error: { message: string } }).error.message).toMatch(/10/);
  });
});

describe('the swimsync tool', () => {
  it('prints the guide for the tool, from code or a bare call', async () => {
    const { text } = await run('return swimsync.guide()');
    expect(text).toContain('swimsync.build(lineup)');
    expect(text).toContain('give the coach the download link');
    expect(text).not.toContain('node swimsync.mjs');
    expect((await run('swimsync.guide();')).text).toBe(text);
  });

  it('builds the same file as the command, and stores it behind a link', async () => {
    fresh();
    const { text, isError } = await run(`return swimsync.build(\`${LINEUP}\`)`);
    expect(isError).toBe(false);
    expect(text).toContain('Built "Meet Entries-Test Dual-20Nov2026-001.zip"');
    const link = linkIn(text);

    const dir = mkdtempSync(join(tmpdir(), 'swimsync-mcp-'));
    try {
      writeFileSync(join(dir, 'lineup.txt'), LINEUP);
      const cli = spawnSync(process.execPath, [join(import.meta.dirname, '../../src/cli.ts'), 'build', 'lineup.txt'], { cwd: dir, encoding: 'utf8' });
      expect(cli.status).toBe(0);
      expect(text.slice(text.indexOf('READBACK'))).toBe(cli.stdout.slice(cli.stdout.indexOf('READBACK')).trimEnd());
      const page = await (await request(new URL(link).pathname)).text();
      expect(page).toContain('Download the zip');
      expect(page).toContain('One, Ann');
      const zip = new Uint8Array(await (await request(`${new URL(link).pathname}/zip`)).arrayBuffer());
      const ours = Buffer.from(readZip(zip)[0]!.data).toString('latin1').split('\r\n').slice(1);
      const theirs = Buffer.from(readZip(readFileSync(join(dir, 'Meet Entries-Test Dual-20Nov2026-001.zip')))[0]!.data).toString('latin1').split('\r\n').slice(1);
      expect(ours).toEqual(theirs); // all but the A1 line, which has the time it was made
      const txt = Buffer.from(await (await request(`${new URL(link).pathname}/txt`)).arrayBuffer());
      expect(txt.equals(readFileSync(join(dir, 'Meet Entries-Test Dual-20Nov2026-001 readback.txt')))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps stored files unreadable without the link', async () => {
    fresh();
    const link = linkIn((await run(`return swimsync.build(\`${LINEUP}\`)`)).text);
    const token = link.slice(-24);
    const [key, value] = [...env.FILES.values][0]!;
    expect(key).not.toContain(token);
    expect(Buffer.from(value!).toString('latin1')).not.toContain('One, Ann');
    expect(Buffer.from(value!).toString('latin1')).not.toContain('Ann');
  });

  it('reads back a build by its link, to change it', async () => {
    const link = linkIn((await run(`return swimsync.build(\`${LINEUP}\`)`)).text);
    const { text } = await run(`const t = swimsync.read("${link}");\nreturn t.includes('ENTRY: 7 | One, Ann | 30.42')`);
    expect(text).toBe('true');
  });

  it('stops at a problem, says what to fix and makes no file', async () => {
    fresh();
    const { text, isError } = await run(`return swimsync.build(\`${LINEUP}ENTRY: 3 | One, Ann | NT\nENTRY: 5 | One, Ann | NT\n\`)`);
    expect(isError).toBe(false);
    expect(text).toContain('PROBLEM: One, Ann is in 3 individual events');
    expect(text).toContain('No file made. 1 problem to fix.');
    expect(env.FILES.values.size).toBe(0);
  });

  it('takes an upload from the coach and reads it', async () => {
    const meet = mockDualMeet();
    const first = await run('return swimsync.upload()');
    const link = linkIn(first.text);
    expect(first.text).toContain('Send the coach this link');
    expect((await run(`return swimsync.read("${link}")`)).text).toContain('Nothing has been uploaded');

    const page = await (await request(new URL(link).pathname)).text();
    expect(page).toContain('type="file"');
    const form = new FormData();
    form.append('file', new File([Buffer.from(writeResultsFile(meet.results), 'latin1')], 'results.hy3'));
    const posted = await postForm(new URL(link).pathname, form);
    expect(await posted.text()).toContain('Uploaded');

    const read = await run(`return swimsync.read("${link}", "OVFT")`);
    expect(read.text).toContain('TEAM: OVFT | Overfit Academy');
    const roster = await run(`return swimsync.roster(["${link}"], { team: "OVFT" })`);
    expect(roster.text).toMatch(/^# BEST: .+ \| \d+ \w+ \| [\d:.]+Y$/m);
  });

  it('can\'t replace a build through the upload page, or an upload once made', async () => {
    const link = linkIn((await run(`return swimsync.build(\`${LINEUP}\`)`)).text);
    const token = link.slice(-24);
    const before = new Uint8Array(await (await request(`/f/${token}/zip`)).arrayBuffer());
    const form = () => {
      const f = new FormData();
      f.append('file', new File([Buffer.from(writeResultsFile(mockDualMeet().results), 'latin1')], 'other.hy3'));
      return f;
    };
    await postForm(`/u/${token}`, form());
    const after = new Uint8Array(await (await request(`/f/${token}/zip`)).arrayBuffer());
    expect(Buffer.from(after).equals(Buffer.from(before))).toBe(true);
    expect((await run(`return swimsync.read("${link}").includes('ENTRY: 7 | One, Ann | 30.42')`)).text).toBe('true');
    const again = await postForm(`/u/${token}`, form());
    expect(again.status).toBe(409);
  });

  it('doesn\'t read an upload that won\'t say how big it is', async () => {
    const form = new FormData();
    form.append('file', new File(['A1'], 'x.hy3'));
    expect((await request('/u/BBBBBBBBBBBBBBBBBBBBBBBB', { method: 'POST', body: form })).status).toBe(411);
  });

  it('refuses an upload that isn\'t a meet file', async () => {
    const form = new FormData();
    form.append('file', new File(['hello'], 'notes.pdf'));
    const res = await postForm('/u/AAAAAAAAAAAAAAAAAAAAAAAA', form);
    expect(res.status).toBe(415);
  });

  it('reads a .hy3 file passed as text', async () => {
    const meet = mockDualMeet();
    const text = writeResultsFile(meet.results);
    const { result } = await rpc('tools/call', { name: 'swimsync', arguments: { code: `return swimsync.read(${JSON.stringify(text)}, 'HALL')` } });
    expect(result.content[0].text).toContain('TEAM: HALL');
  });

  it('opens at most 8 MB of zips in one run, so a small zip can\'t unpack into a huge one', async () => {
    const zipOf = (mb: number) => Buffer.from(writeZip([{ name: 'Hfile001.hy3', data: Buffer.alloc(mb * 1024 * 1024, 0x41) }], new Date(2026, 9, 12))).toString('base64');
    const bomb = await run(`return swimsync.read("${zipOf(9)}")`);
    expect(bomb.isError).toBe(true);
    expect(bomb.text).toMatch(/too large/);
    const five = zipOf(5);
    const twice = await run(`try { swimsync.read("${five}") } catch (e) { if (/too large/.test(e.message)) return 'first: ' + e.message } return swimsync.read("${five}")`);
    expect(twice.text).toMatch(/^PROBLEM: .*too large/);
    const again = await run(`return swimsync.read("${five}")`);
    expect(again.text).not.toMatch(/too large/);
  });

  it('takes at most 10 files in one roster', async () => {
    const text = writeResultsFile(mockDualMeet().results);
    const { text: out, isError } = await run(`return swimsync.roster(Array(11).fill(${JSON.stringify(text)}), 'HALL')`);
    expect(isError).toBe(true);
    expect(out).toMatch(/at most 10/);
  });

  it('refuses code too big to be a lineup, pointing at upload', async () => {
    const { text, isError } = await run(`return "${'x'.repeat(500_001)}".length`);
    expect(isError).toBe(true);
    expect(text).toContain('use swimsync.upload()');
  });

  it('prints a program\'s events', async () => {
    const { text } = await run("return swimsync.events('high-school girls diving jv-first')");
    expect(text.split('\n')[0]).toMatch(/^Event 1 /);
  });

  it('says when a link has expired', async () => {
    const { text, isError } = await run('return swimsync.read("https://swimsync.test/f/AAAAAAAAAAAAAAAAAAAAAAAA")');
    expect(isError).toBe(true);
    expect(text).toContain('has expired');
  });

  it('shows an expired download page', async () => {
    const res = await request('/f/AAAAAAAAAAAAAAAAAAAAAAAA');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('This link has expired');
  });
});

describe('the sandbox', () => {
  const FUNCTIONS = { echo: (x: unknown) => x, fail: () => { throw new Error('it broke'); } };
  const LIMITS = { ms: 5000, steps: 20_000, calls: 50, stackBytes: 512 * 1024, resultChars: 1000, logChars: 1000, argChars: 1000 };
  const sandbox = (code: string, ms = 5000) => runCode(QuickJS, code, FUNCTIONS, { ...LIMITS, ms });

  it('returns text as it is and anything else as JSON', () => {
    expect(sandbox('return swimsync.echo("hi")').text).toBe('hi');
    expect(sandbox('return { a: [1, 2] }').text).toBe('{\n "a": [\n  1,\n  2\n ]\n}');
  });

  it('lets the code await a function, though none are async', () => {
    expect(sandbox('const x = await swimsync.echo(2); return x * 2').text).toBe('4');
  });

  it('passes a function\'s error to the code, which can catch it', () => {
    expect(sandbox('try { swimsync.fail() } catch (e) { return "caught " + e.message }').text).toBe('caught it broke');
    expect(sandbox('return swimsync.fail()')).toEqual({ text: 'PROBLEM: it broke', isError: true });
  });

  it('names the functions when one is misspelled', () => {
    expect(sandbox('return swimsync.bild("x")').text).toContain('There is no swimsync.bild. The functions are swimsync.echo, swimsync.fail.');
  });

  it('says where a syntax error is', () => {
    const r = sandbox('const a = 1;\nreturn a +;');
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/SyntaxError/);
  });

  it('stops code that runs too long', () => {
    expect(sandbox('while (true) {}', 200)).toEqual({ text: 'The code ran too long and was stopped. Do less per run.', isError: true });
  });

  it('stops a runaway loop where the clock stands still, as it does on Cloudflare', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      expect(runCode(QuickJS, 'while (true) {}', FUNCTIONS, { ...LIMITS, steps: 50 })).toEqual({ text: 'The code ran too long and was stopped. Do less per run.', isError: true });
    } finally {
      now.mockRestore();
    }
  });

  it('stops code that uses too much memory, and says the engine is worn', async () => {
    const engine = await loadEngine(variant);
    const r = runCode(engine.QuickJS, 'const a = []; while (true) a.push(new Array(10000).fill(1));', FUNCTIONS, LIMITS);
    expect(r).toEqual({ text: 'The code ran out of memory.', isError: true });
    expect(engine.worn()).toBe(true);
    expect((await loadEngine(variant)).worn()).toBe(false);
  });

  it('has no way out: no fetch, require, process or files', () => {
    expect(sandbox('return [typeof fetch, typeof require, typeof process, typeof XMLHttpRequest, typeof WebAssembly].join()').text).toBe('undefined,undefined,undefined,undefined,undefined');
  });

  it('hints when nothing comes back, and keeps console output', () => {
    expect(sandbox('const a = 1;').text).toContain('End it with return');
    expect(sandbox('console.log("note", { b: 1 }); return "done"').text).toBe('note {"b":1}\ndone');
  });

  it('cuts a huge result, saying so', () => {
    expect(sandbox('return "x".repeat(5000)').text).toContain('\n… The result was cut at 1000 characters.');
  });

  it('refuses an argument too big to pass, before it leaves the sandbox', () => {
    const echo = vi.fn((x: unknown) => x);
    const r = runCode(QuickJS, 'return swimsync.echo("x".repeat(5000))', { echo }, LIMITS);
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/^PROBLEM: That's too much to pass to swimsync\.echo/);
    expect(echo).not.toHaveBeenCalled();
  });

  it('cuts a huge error message and a huge console line, saying so', () => {
    const thrown = sandbox('throw new Error("x".repeat(5000))');
    expect(thrown.isError).toBe(true);
    expect(thrown.text.length).toBeLessThan(1100);
    expect(thrown.text).toContain('cut at 1000 characters');
    const logged = sandbox('console.log("y".repeat(5000)); return "done"');
    expect(logged.text.length).toBeLessThan(1300);
    expect(logged.text).toContain('console output cut at 1000 characters');
  });

  it('still cuts to size when the code tampers with what the cutting uses', () => {
    const tamper = 'String.prototype.slice = function () { return this + this + this; }; globalThis.String = (v) => "z".repeat(9000); Array.prototype.join = function () { return "w".repeat(9000); };';
    for (const code of [
      `${tamper} return "x".repeat(5000)`,
      `${tamper} throw new Error("x".repeat(5000))`,
      `${tamper} throw { message: { toString() { return "x".repeat(9000); } } }`,
      `${tamper} console.log("y".repeat(5000), 1); return "done"`,
    ]) {
      expect(sandbox(code).text.length, code.slice(tamper.length)).toBeLessThan(1300);
    }
  });

  it('says when a result can\'t be shown as JSON', () => {
    const r = sandbox('const a = {}; a.self = a; return a');
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/circular/i);
  });

  it('caps how many calls a run makes', () => {
    const r = sandbox('for (let i = 0; i < 1000; i++) swimsync.echo(i); return "done"');
    expect(r).toEqual({ text: "PROBLEM: That's more than 50 swimsync calls in one run. Do less per run.", isError: true });
  });

  it('stops at the deadline even when the time goes in the calls', () => {
    const slow = { wait: () => { const end = Date.now() + 60; while (Date.now() < end); return 1; } };
    const r = runCode(QuickJS, 'let n = 0; while (true) { try { n += swimsync.wait(); } catch (e) { return "stopped after " + n + ": " + e.message; } }', slow, { ...LIMITS, ms: 200 });
    expect(r.text).toMatch(/^stopped after [1-5]: The code ran too long/);
  });
});

beforeAll(fresh);
afterAll(fresh);

const callAt = async (path: string, method: string, params?: object) => {
  const res = await request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return (await res.json()) as { result?: any; error?: { code: number; message: string } };
};
const tool = async (name: string, args: object = {}) => {
  const { result } = await callAt('/chatgpt', 'tools/call', { name, arguments: args });
  return { text: result.content[0].text as string, isError: result.isError as boolean };
};

describe('the separate tools, for apps that want one tool per function', () => {
  it('lists the six functions as tools, each saying plainly whether it writes', async () => {
    const { result } = await callAt('/chatgpt', 'tools/list');
    const tools = result.tools as { name: string; title: string; description: string; inputSchema: any; annotations: Record<string, unknown> }[];
    expect(tools.map((t) => t.name)).toEqual(['guide', 'read', 'roster', 'events', 'build', 'upload']);
    for (const t of tools) {
      expect(t.title).toBeTruthy();
      expect(t.description.length).toBeLessThan(1000);
      expect(t.inputSchema.additionalProperties).toBe(false);
      expect(t.annotations).toMatchObject({ destructiveHint: false, openWorldHint: false });
      expect(t.annotations.readOnlyHint).toBe(!['build', 'upload'].includes(t.name));
    }
  });

  it('says hello like the code tool does', async () => {
    const { result } = await callAt('/chatgpt', 'initialize', { protocolVersion: '2025-06-18' });
    expect(result.serverInfo.name).toBe('swimsync');
    expect(result.capabilities).toEqual({ tools: {} });
  });

  it('gives a guide written for tools, not code', async () => {
    const { text } = await tool('guide');
    expect(text).toContain('build(lineup)');
    expect(text).toContain('give the coach the download link');
    expect(text).not.toContain('return swimsync');
  });

  it('builds a file behind a link and reads it back by that link', async () => {
    fresh();
    const built = await tool('build', { lineup: LINEUP });
    expect(built.isError).toBe(false);
    expect(built.text).toContain('Download it here');
    const read = await tool('read', { file: linkIn(built.text) });
    expect(read.text).toContain('SWIMMER: One, Ann');
  });

  it('takes an upload from the coach and makes a roster from it', async () => {
    fresh();
    const link = linkIn((await tool('upload')).text);
    const built = await tool('build', { lineup: LINEUP });
    const zip = (await request(`${new URL(linkIn(built.text)).pathname}/zip`)).body!;
    const form = new FormData();
    form.append('file', new File([await new Response(zip).arrayBuffer()], 'entries.zip'));
    expect((await postForm(new URL(link).pathname, form)).status).toBe(200);
    expect((await tool('roster', { files: [link] })).text).toContain('SWIMMER: One, Ann');
  });

  it('prints a program\'s events', async () => {
    expect((await tool('events', { program: 'iowa-girls-dual' })).text).toContain('Event 1 Girls 200 Yard Medley Relay');
  });

  it('reports a function\'s error as a tool error, and an unknown tool as a protocol error', async () => {
    const bad = await tool('read', { file: 'not a file' });
    expect(bad.isError).toBe(true);
    expect(bad.text).toMatch(/isn't a file this can read/);
    expect((await callAt('/chatgpt', 'tools/call', { name: 'swimsync', arguments: {} })).error?.code).toBe(-32602);
  });

  it('keeps the code tool to itself at /mcp', async () => {
    const { result } = await rpc('tools/list');
    expect(result.tools.map((t: { name: string }) => t.name)).toEqual(['swimsync']);
  });
});

describe('the site', () => {
  it('serves the home, help, privacy and terms pages for anyone to find', async () => {
    for (const path of ['/', '/help', '/privacy', '/terms']) {
      const res = await request(path);
      expect(res.status, path).toBe(200);
      expect(res.headers.get('Content-Type')).toContain('text/html');
      expect(res.headers.get('X-Robots-Tag')).toBeNull();
      expect(await res.text()).toContain('<h1');
    }
    const home = await (await request('/')).text();
    expect(home).toContain(`${ORIGIN}/mcp`);
    expect(home).toContain('https://github.com/drewbloom/swimsync');
    expect(await (await request('/privacy')).text()).toContain('24 hours');
  });

  it('keeps download and upload pages out of search engines', async () => {
    const res = await request('/u/abcdefghijklmnopqrstuvwx');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
  });

  it('serves its icon', async () => {
    const svg = await request('/icon.svg');
    expect(svg.headers.get('Content-Type')).toBe('image/svg+xml');
    const png = await request('/icon.png');
    expect(png.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await png.arrayBuffer()).slice(1, 4)).toEqual(new Uint8Array([0x50, 0x4e, 0x47]));
    const ico = await request('/favicon.ico');
    expect(ico.headers.get('Content-Type')).toBe('image/x-icon');
    expect(new Uint8Array(await ico.arrayBuffer()).slice(0, 4)).toEqual(new Uint8Array([0, 0, 1, 0]));
  });

  it('proves the domain to the MCP Registry and to OpenAI, once it has their values', async () => {
    expect((await request('/.well-known/mcp-registry-auth')).status).toBe(404);
    expect((await request('/.well-known/openai-apps-challenge')).status).toBe(404);
    const withKeys = { ...env, MCP_REGISTRY_KEY: 'abc123', OPENAI_APPS_CHALLENGE: 'token-xyz' };
    const at = (path: string) => handle(new Request(`${ORIGIN}${path}`), withKeys, QuickJS);
    expect(await (await at('/.well-known/mcp-registry-auth')).text()).toBe('v=MCPv1; k=ed25519; p=abc123');
    expect(await (await at('/.well-known/openai-apps-challenge')).text()).toBe('token-xyz');
  });
});
