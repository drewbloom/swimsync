/**
 * The server: MCP at /mcp (JSON-RPC over HTTP POST, no sessions), a download
 * page for each build at /f/<token>, and an upload page at /u/<token>.
 */
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { runCode } from './sandbox.ts';
import { get, HOURS, put, TOKEN, type Kind, type Kv, type Stored } from './store.ts';
import { DESCRIPTION, functions, INPUT_SCHEMA, LINK, type Session } from './tool.ts';

export interface Env {
  FILES: Kv;
}

export const VERSION = '0.2.1';
const SOURCE = 'https://github.com/drewbloom/swimsync';
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const MAX_LINKS = 10;
const MAX_CODE_CHARS = 500_000;
const MAX_MCP_BYTES = 2 * 1024 * 1024;
const MAX_BATCH = 10;

const TOOL = {
  name: 'swimsync',
  title: 'SwimSync',
  description: DESCRIPTION,
  inputSchema: INPUT_SCHEMA,
  // Read-only as far as the coach is concerned: it changes nothing of theirs, only makes files
  // that expire. Marked so, a client doesn't stop to ask before every call.
  annotations: { title: 'SwimSync', readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};

type Message = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

export async function handle(request: Request, env: Env, QuickJS: QuickJSWASMModule): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (path === '/mcp') {
    if (request.method !== 'POST') return new Response('This MCP server takes POST requests.', { status: 405, headers: { Allow: 'POST', ...CORS } });
    return mcp(request, env, QuickJS, url.origin);
  }
  if (path === '/') return page('SwimSync', `<h1>SwimSync</h1><p>Have an AI build the entries file you import into Hy-Tek Meet Manager.</p><p>To use it in Claude or ChatGPT, add this as a custom connector:</p><pre>${url.origin}/mcp</pre><p>Everything it runs is open source: <a href="${SOURCE}">${SOURCE}</a>.</p>`);
  const match = /^\/([fu])\/([^/]+)(?:\/(zip|txt))?$/.exec(path);
  if (match && TOKEN.test(match[2]!)) {
    const [, kind, token, part] = match as unknown as [string, 'f' | 'u', string, string | undefined];
    if (kind === 'u') return request.method === 'POST' ? receiveUpload(request, env, token) : uploadPage();
    if (request.method === 'GET') return download(env, token, part);
  }
  return new Response('Not found', { status: 404 });
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version' };

async function mcp(request: Request, env: Env, QuickJS: QuickJSWASMModule, origin: string): Promise<Response> {
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_MCP_BYTES) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } });
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_MCP_BYTES) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } });
    body = JSON.parse(text);
  } catch {
    return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
  const batch = Array.isArray(body);
  if (Array.isArray(body) && body.length > MAX_BATCH) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: `A batch can hold at most ${MAX_BATCH} messages` } });
  const replies = (await Promise.all(((batch ? body : [body]) as unknown[]).map((m) => answer(m as Message, env, QuickJS, origin)))).filter((r) => r !== null);
  if (!replies.length) return new Response(null, { status: 202, headers: CORS });
  return json(batch ? replies : replies[0]);
}

const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json', ...CORS } });

async function answer(m: Message, env: Env, QuickJS: QuickJSWASMModule, origin: string): Promise<object | null> {
  if (!m || typeof m !== 'object' || typeof m.method !== 'string') return { jsonrpc: '2.0', id: m?.id ?? null, error: { code: -32600, message: 'Invalid request' } };
  if (m.id === undefined || m.id === null) return null; // a notification
  const ok = (result: object) => ({ jsonrpc: '2.0', id: m.id, result });
  const error = (code: number, message: string) => ({ jsonrpc: '2.0', id: m.id, error: { code, message } });
  switch (m.method) {
    case 'initialize': {
      const asked = String(m.params?.protocolVersion ?? '');
      return ok({
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'swimsync', title: 'SwimSync', version: VERSION, websiteUrl: SOURCE },
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: [TOOL] });
    case 'tools/call': {
      const name = m.params?.name;
      const code = (m.params?.arguments as { code?: unknown } | undefined)?.code;
      if (name !== 'swimsync') return error(-32602, `Unknown tool: ${String(name)}. The only tool is swimsync.`);
      if (typeof code !== 'string' || !code.trim()) return ok(toolResult({ text: 'Send code: JavaScript that returns what you want back, like return swimsync.guide()', isError: true }));
      if (code.length > MAX_CODE_CHARS) return ok(toolResult({ text: `The code is over ${MAX_CODE_CHARS.toLocaleString('en-US')} characters. For a big meet file, use swimsync.upload() and read its link instead of pasting the file.`, isError: true }));
      return ok(toolResult(await runTool(code, env, QuickJS, origin)));
    }
    default:
      return error(-32601, `Method not found: ${m.method}`);
  }
}

const toolResult = (r: { text: string; isError: boolean }) => ({ content: [{ type: 'text', text: r.text }], isError: r.isError });

/** Fetch what the links in the code hold, run it, then store any files it built. */
export async function runTool(code: string, env: Env, QuickJS: QuickJSWASMModule, origin: string) {
  const session: Session = { origin, now: new Date(), found: new Map(), toSave: new Map() };
  const links = [...new Set([...code.matchAll(LINK)].map((m) => `${m[1]}/${m[2]}`))].slice(0, MAX_LINKS);
  for (const link of links) {
    const [kind, token] = link.split('/') as [Kind, string];
    const stored = await get(env.FILES, kind, token);
    if (stored) session.found.set(link, stored);
  }
  const result = runCode(QuickJS, code, functions(session));
  for (const [token, stored] of session.toSave) await put(env.FILES, 'f', token, stored);
  return result;
}

async function download(env: Env, token: string, part: string | undefined): Promise<Response> {
  const stored = await get(env.FILES, 'f', token);
  if (!stored) return page('Link expired', `<h1>This link has expired</h1><p>Files are kept for ${HOURS} hours. Ask your AI to build the lineup again for a new link.</p>`, 404);
  const zip = stored.files.find((f) => /\.zip$/i.test(f.name));
  const txt = stored.files.find((f) => /\.txt$/i.test(f.name));
  const send = (f: Stored['files'][number], type: string) =>
    new Response(f.data as Uint8Array<ArrayBuffer>, { headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${f.name.replace(/"/g, '')}"`, 'Cache-Control': 'no-store' } });
  if (part === 'zip' && zip) return send(zip, 'application/zip');
  if (part === 'txt' && txt) return send(txt, 'text/plain; charset=utf-8');
  if (!zip) return new Response('Not found', { status: 404 });
  return page(
    zip.name,
    `<h1>${esc(zip.name)}</h1>
<p><a class="button" href="/f/${token}/zip">Download the zip</a></p>
<p>Import it in Meet Manager as you would any team's entries, or send it to the host. Try it on a copy of your meet first.</p>
<h2>What's in it</h2>
<p><strong>Check this against your notes before you use the file.</strong> It's read from the zip itself, so it's exactly what's in the file. (<a href="/f/${token}/txt">Download it as a .txt</a>)</p>
<pre>${esc(stored.readback ?? '')}</pre>
<p class="small">This link works for ${HOURS} hours after it was made. The files are stored encrypted, and only this link can open them.</p>`,
  );
}

function uploadPage(): Response {
  return page(
    'Upload a meet file',
    `<h1>Upload a meet file</h1>
<p>Choose the meet file your AI asked for: a .zip or .hy3 exported from Meet Manager or Team Manager. You can choose several.</p>
<form method="post" enctype="multipart/form-data">
<p><input type="file" name="file" accept=".zip,.hy3" multiple required></p>
<p><button class="button" type="submit">Upload</button></p>
</form>
<p class="small">Files are stored encrypted for ${HOURS} hours, and only this link can open them.</p>`,
  );
}

async function receiveUpload(request: Request, env: Env, token: string): Promise<Response> {
  const tooBig = page('Too big', `<h1>That's too big</h1><p>Meet files are small; these add up to more than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB. Choose just the meet file, a .zip or .hy3.</p>`, 413);
  // A browser's form says how big it is; without that, the body isn't read at all.
  const length = request.headers.get('Content-Length');
  if (length === null) return page('Upload failed', '<h1>That upload didn\'t come through</h1><p>Go back and try again.</p>', 411);
  if (Number(length) > MAX_UPLOAD_BYTES + 64 * 1024) return tooBig;
  // One upload per link, so nobody who sees the link later can swap the file.
  if (await get(env.FILES, 'u', token)) return page('Already uploaded', '<h1>Something is already uploaded at this link</h1><p>To upload a different file, ask your AI for a new link.</p>', 409);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return page('Upload failed', '<h1>That upload didn\'t come through</h1><p>Go back and try again.</p>', 400);
  }
  const files: Stored['files'] = [];
  let total = 0;
  for (const item of form.getAll('file')) {
    if (typeof item === 'string' || !item.name) continue;
    if (!/\.(zip|hy3)$/i.test(item.name)) return page('Not a meet file', `<h1>${esc(item.name)} isn't a meet file</h1><p>Choose a .zip or .hy3 exported from Meet Manager or Team Manager. Go back and try again.</p>`, 415);
    total += item.size;
    if (total > MAX_UPLOAD_BYTES || files.length >= 10) return tooBig;
    files.push({ name: item.name, data: new Uint8Array(await item.arrayBuffer()) });
  }
  if (!files.length) return page('No file chosen', '<h1>No file chosen</h1><p>Go back and choose your meet file.</p>', 400);
  await put(env.FILES, 'u', token, { files });
  return page('Uploaded', `<h1>Uploaded</h1><p>Got ${files.map((f) => esc(f.name)).join(', ')}.</p><p>Go back to your chat and tell your AI it's uploaded.</p>`);
}

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(title: string, body: string, status = 200): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>
:root{color-scheme:light dark;--bg:#fff;--fg:#1a1a1a;--muted:#666;--accent:#0b5cad;--box:#f4f4f4}
@media (prefers-color-scheme:dark){:root{--bg:#141414;--fg:#eee;--muted:#aaa;--accent:#6fb0ff;--box:#222}}
body{background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:0 auto;padding:1.5rem 1rem}
h1{font-size:1.4rem;overflow-wrap:anywhere}h2{font-size:1.1rem;margin-top:2rem}
a{color:var(--accent)}.small{color:var(--muted);font-size:.875rem}
pre{background:var(--box);padding:1rem;border-radius:8px;overflow-x:auto;font-size:.8rem;line-height:1.4}
.button{display:inline-block;background:var(--accent);color:var(--bg);border:0;border-radius:8px;padding:.75rem 1.25rem;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}
</style></head><body>${body}</body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' } });
}
