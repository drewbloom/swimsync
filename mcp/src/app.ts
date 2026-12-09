/**
 * The server: MCP at /mcp (JSON-RPC over HTTP POST, no sessions) with one tool
 * that runs code, the same functions as separate tools at /chatgpt, a download
 * page for each build at /f/<token>, an upload page at /u/<token>, the site's
 * own pages (site.ts, guides.ts), and what crawlers read (seo.ts).
 */
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { runCode } from './sandbox.ts';
import { get, HOURS, put, TOKEN, type Kind, type Kv, type Stored } from './store.ts';
import { docs } from './docs.ts';
import { connectorPage, esc, help, home, icon, notFound, og, page, privacy, SOURCE, terms } from './site.ts';
import { guidePage, guidesHub } from './guides.ts';
import { file, llmsTxt, robots, sitemap } from './seo.ts';
import { ARGUMENTS, DESCRIPTION, functions, INPUT_SCHEMA, LINK, SEPARATE_TOOLS, type Session } from './tool.ts';

export interface Env {
  FILES: Kv;
  /** The public key that proves swimsync.me to the MCP Registry (wrangler.toml). */
  MCP_REGISTRY_KEY?: string;
  /** The token OpenAI gives to prove swimsync.me for a ChatGPT app (wrangler.toml). */
  OPENAI_APPS_CHALLENGE?: string;
}

/** Which tools an MCP endpoint offers: the one that runs code, or one per function. */
type Surface = 'tool' | 'tools';

export const VERSION = '0.3.0';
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
  if (path === '/mcp' || path === '/chatgpt') {
    if (request.method !== 'POST') {
      // Someone pasted the connector address into a browser: say what it's for. MCP clients get the plain answer.
      const browser = request.method === 'GET' && (request.headers.get('Accept') ?? '').includes('text/html');
      const res = browser ? connectorPage(path) : new Response('This MCP server takes POST requests.', { status: 405 });
      res.headers.set('Allow', 'POST');
      for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
      return res;
    }
    return mcp(request, env, QuickJS, url.origin, path === '/mcp' ? 'tool' : 'tools');
  }
  const site = sitePage(path, url.origin);
  if (site) {
    // One address per page: /help/ moves to /help.
    if (url.pathname !== path && (request.method === 'GET' || request.method === 'HEAD')) return new Response(null, { status: 301, headers: { Location: `${path}${url.search}` } });
    return site;
  }
  if (path === '/sitemap.xml') return file(sitemap(), 'application/xml; charset=utf-8');
  if (path === '/robots.txt') return file(robots(), 'text/plain; charset=utf-8');
  if (path === '/llms.txt') return file(llmsTxt(), 'text/plain; charset=utf-8');
  if (path === '/og.png') return og();
  if (path === '/icon.svg') return icon('svg');
  if (path === '/icon.png') return icon('png');
  if (path === '/favicon.ico') return icon('ico');
  if (path === '/.well-known/mcp-registry-auth' && env.MCP_REGISTRY_KEY) return plain(`v=MCPv1; k=ed25519; p=${env.MCP_REGISTRY_KEY}`);
  if (path === '/.well-known/openai-apps-challenge' && env.OPENAI_APPS_CHALLENGE) return plain(env.OPENAI_APPS_CHALLENGE);
  const match = /^\/([fu])\/([^/]+)(?:\/(zip|txt))?$/.exec(path);
  if (match && TOKEN.test(match[2]!)) {
    const [, kind, token, part] = match as unknown as [string, 'f' | 'u', string, string | undefined];
    if (kind === 'u') return request.method === 'POST' ? receiveUpload(request, env, token) : uploadPage();
    if (request.method === 'GET') return download(env, token, part);
  }
  return notFound();
}

/** The site's own pages, the ones in the sitemap. */
function sitePage(path: string, origin: string): Response | null {
  if (path === '/') return home(origin);
  if (path === '/help') return help(origin);
  if (path === '/docs') return docs(origin, VERSION);
  if (path === '/privacy') return privacy();
  if (path === '/terms') return terms();
  if (path === '/guides') return guidesHub();
  const guide = /^\/guides\/([a-z0-9-]+)$/.exec(path);
  return guide ? guidePage(guide[1]!) : null;
}

const plain = (text: string) => new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version' };

async function mcp(request: Request, env: Env, QuickJS: QuickJSWASMModule, origin: string, surface: Surface): Promise<Response> {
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
  const replies = (await Promise.all(((batch ? body : [body]) as unknown[]).map((m) => answer(m as Message, env, QuickJS, origin, surface)))).filter((r) => r !== null);
  if (!replies.length) return new Response(null, { status: 202, headers: CORS });
  return json(batch ? replies : replies[0]);
}

const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json', ...CORS } });

async function answer(m: Message, env: Env, QuickJS: QuickJSWASMModule, origin: string, surface: Surface): Promise<object | null> {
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
      return ok({ tools: surface === 'tool' ? [TOOL] : SEPARATE_TOOLS });
    case 'tools/call': {
      const name = m.params?.name;
      if (surface === 'tools') {
        if (typeof name !== 'string' || !Object.hasOwn(ARGUMENTS, name)) return error(-32602, `Unknown tool: ${String(name)}. The tools are ${Object.keys(ARGUMENTS).join(', ')}.`);
        const args = m.params?.arguments;
        return ok(toolResult(await runSeparate(name, args && typeof args === 'object' ? (args as Record<string, unknown>) : {}, env, origin)));
      }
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

/** A session holding what the links in `text` point to, fetched up front: the functions themselves don't wait. */
async function sessionFor(text: string, env: Env, origin: string): Promise<Session> {
  const session: Session = { origin, now: new Date(), found: new Map(), toSave: new Map() };
  const links = [...new Set([...text.matchAll(LINK)].map((m) => `${m[1]}/${m[2]}`))].slice(0, MAX_LINKS);
  for (const link of links) {
    const [kind, token] = link.split('/') as [Kind, string];
    const stored = await get(env.FILES, kind, token);
    if (stored) session.found.set(link, stored);
  }
  return session;
}

const save = async (session: Session, env: Env) => {
  for (const [token, stored] of session.toSave) await put(env.FILES, 'f', token, stored);
};

/** Fetch what the links in the code hold, run it, then store any files it built. */
export async function runTool(code: string, env: Env, QuickJS: QuickJSWASMModule, origin: string) {
  const session = await sessionFor(code, env, origin);
  const result = runCode(QuickJS, code, functions(session));
  await save(session, env);
  return result;
}

/** One of the separate tools: the same function the code would call, with its arguments by name. */
async function runSeparate(name: string, args: Record<string, unknown>, env: Env, origin: string) {
  const sent = JSON.stringify(args);
  if (sent.length > MAX_CODE_CHARS) return { text: `That's over ${MAX_CODE_CHARS.toLocaleString('en-US')} characters. For a big meet file, use upload and pass its link instead of the file.`, isError: true };
  const session = await sessionFor(sent, env, origin);
  try {
    const value = functions(session, 'tools')[name]!(...ARGUMENTS[name]!.map((key) => args[key]));
    await save(session, env);
    return { text: typeof value === 'string' ? value : JSON.stringify(value, null, 1), isError: false };
  } catch (e) {
    return { text: e instanceof Error ? e.message : String(e), isError: true };
  }
}

async function download(env: Env, token: string, part: string | undefined): Promise<Response> {
  const stored = await get(env.FILES, 'f', token);
  if (!stored) return page('Link expired', `<h1>This link has expired</h1><p>Files are kept for ${HOURS} hours. Ask your AI to build the lineup again for a new link.</p>`, { status: 404 });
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
  const tooBig = page('Too big', `<h1>That's too big</h1><p>Meet files are small; these add up to more than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB. Choose just the meet file, a .zip or .hy3.</p>`, { status: 413 });
  // A browser's form says how big it is; without that, the body isn't read at all.
  const length = request.headers.get('Content-Length');
  if (length === null) return page('Upload failed', '<h1>That upload didn\'t come through</h1><p>Go back and try again.</p>', { status: 411 });
  if (Number(length) > MAX_UPLOAD_BYTES + 64 * 1024) return tooBig;
  // One upload per link, so nobody who sees the link later can swap the file.
  if (await get(env.FILES, 'u', token)) return page('Already uploaded', '<h1>Something is already uploaded at this link</h1><p>To upload a different file, ask your AI for a new link.</p>', { status: 409 });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return page('Upload failed', '<h1>That upload didn\'t come through</h1><p>Go back and try again.</p>', { status: 400 });
  }
  const files: Stored['files'] = [];
  let total = 0;
  for (const item of form.getAll('file')) {
    if (typeof item === 'string' || !item.name) continue;
    if (!/\.(zip|hy3)$/i.test(item.name)) return page('Not a meet file', `<h1>${esc(item.name)} isn't a meet file</h1><p>Choose a .zip or .hy3 exported from Meet Manager or Team Manager. Go back and try again.</p>`, { status: 415 });
    total += item.size;
    if (total > MAX_UPLOAD_BYTES || files.length >= 10) return tooBig;
    files.push({ name: item.name, data: new Uint8Array(await item.arrayBuffer()) });
  }
  if (!files.length) return page('No file chosen', '<h1>No file chosen</h1><p>Go back and choose your meet file.</p>', { status: 400 });
  await put(env.FILES, 'u', token, { files });
  return page('Uploaded', `<h1>Uploaded</h1><p>Got ${files.map((f) => esc(f.name)).join(', ')}.</p><p>Go back to your chat and tell your AI it's uploaded.</p>`);
}
