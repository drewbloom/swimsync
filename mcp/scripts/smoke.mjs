// Try a running server end to end: node scripts/smoke.mjs [http://127.0.0.1:8787]
// Builds a made-up lineup, downloads it, uploads it back and reads it.
const base = (process.argv[2] ?? 'http://127.0.0.1:8787').replace(/\/$/, '');
let id = 0;
const rpc = async (method, params) => {
  const res = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  const body = await res.json();
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
};
const run = async (code) => {
  const t = Date.now();
  const r = await rpc('tools/call', { name: 'swimsync', arguments: { code } });
  return { text: r.content[0].text, isError: r.isError, ms: Date.now() - t };
};
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) process.exitCode = 1;
};

const LINEUP = `MEET: Smoke Test Dual
DATE: 2026-12-08
COURSE: Y
TEAM: SMOK | Smoke Test High School
PROGRAM: high-school girls diving jv-first
SWIMMER: One, Ann | F | 9
SWIMMER: Two, Bea | F | 10
SWIMMER: Three, Cal | F | 11
SWIMMER: Four, Dee | F | 12
ENTRY: 7 | One, Ann | 30.42
RELAY: 1 | A | One, Ann / Two, Bea / Three, Cal / Four, Dee | 2:05.10
`;

const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } });
check(init.serverInfo.name === 'swimsync', `initialize: ${init.serverInfo.name} ${init.serverInfo.version}, protocol ${init.protocolVersion}`);
const { tools } = await rpc('tools/list');
check(tools.length === 1 && tools[0].name === 'swimsync', `tools/list: ${tools.map((t) => t.name)} (${tools[0].description.length} characters)`);

const guide = await run('return swimsync.guide()');
check(!guide.isError && guide.text.includes('swimsync.build(lineup)'), `guide: ${guide.text.length} characters in ${guide.ms} ms`);

const built = await run(`return swimsync.build(\`${LINEUP}\`)`);
const link = /https?:\/\/\S+\/f\/[A-Za-z0-9_-]{24}/.exec(built.text)?.[0];
check(!built.isError && !!link, `build: ${built.ms} ms, link ${link ? 'given' : 'missing'}`);
if (!link) process.exit(1);
const local = (l) => `${base}${new URL(l).pathname}`;
const page = await (await fetch(local(link))).text();
check(page.includes('Download the zip') && page.includes('One, Ann'), 'download page shows the readback');
const zip = new Uint8Array(await (await fetch(`${local(link)}/zip`)).arrayBuffer());
check(zip[0] === 0x50 && zip[1] === 0x4b, `zip downloads: ${zip.length} bytes`);

const up = await run('return swimsync.upload()');
const upLink = /https?:\/\/\S+\/u\/[A-Za-z0-9_-]{24}/.exec(up.text)?.[0];
check(!!upLink, 'upload gives a link');
const form = new FormData();
form.append('file', new Blob([zip]), 'Meet Entries-Smoke Test Dual-08Dec2026-001.zip');
const posted = await (await fetch(local(upLink), { method: 'POST', body: form })).text();
check(posted.includes('Uploaded'), 'upload page takes the zip');
const read = await run(`return swimsync.read("${upLink}")`);
check(read.text.includes('ENTRY: 7 | One, Ann | 30.42'), `read the upload: ${read.ms} ms`);

const loop = await run('while (true) {}');
check(loop.isError && /stopped/.test(loop.text), `a runaway loop is stopped: ${loop.ms} ms`);
const memory = await run('const a = []; while (true) a.push(new Array(10000).fill(1));');
check(memory.isError && /memory/.test(memory.text), `a memory bomb is stopped: ${memory.ms} ms`);
const after = await run('return swimsync.events("iowa-girls-dual").split("\\n").length');
check(after.text === '24', `the next run still works: ${after.text} events`);
