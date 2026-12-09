/**
 * swimsync.me/docs: the MCP server's documentation on one page. What it is, why
 * it's one tool that runs code, the sandbox's limits and every function. The
 * limits and the /chatgpt tools come from the code, so the page can't drift.
 */
import { breadcrumbs, esc, REGISTRY_NAME, REGISTRY_URL, SOURCE, SUPPORT, techArticle } from './seo.ts';
import { LIMITS } from './sandbox.ts';
import { page } from './site.ts';
import { HOURS } from './store.ts';
import { SEPARATE_TOOLS } from './tool.ts';

const TITLE = 'SwimSync MCP server documentation';
const DESCRIPTION = 'How the SwimSync MCP server works: one tool that runs a short JavaScript program in a sandbox, its limits, and every function it offers.';
const n = (x: number) => x.toLocaleString('en-US');

/** The functions, in the order an AI usually meets them. `id` matches the /chatgpt tool of the same name. */
const FUNCTIONS: { id: string; call: string; does: string; returns: string; example: string }[] = [
  {
    id: 'guide',
    call: 'swimsync.guide()',
    does: 'The instructions the AI follows: how to write a lineup, where a meet\'s events come from, the entry limits each swimmer is checked against, and how to work with the coach. The tool\'s description tells the AI to call it first.',
    returns: 'Text.',
    example: 'return swimsync.guide()',
  },
  {
    id: 'read',
    call: 'swimsync.read(file, team?)',
    does: 'Opens an existing meet file (a .zip or .hy3 exported from Meet Manager or Team Manager) as a lineup, to change it or reuse its roster. If the file holds more than one team, pass the team\'s code; without one, it shows the first team and names the others.',
    returns: 'The file as lineup text, ready to edit and pass to build.',
    example: 'return swimsync.read("https://swimsync.me/u/…")',
  },
  {
    id: 'roster',
    call: 'swimsync.roster(files, team?)',
    does: `Merges up to 10 past meet files into one roster, with each swimmer's best time in each event, to use as seed times.`,
    returns: 'A SWIMMER line for everyone, then each swimmer\'s best time in each event.',
    example: 'return swimsync.roster(["https://swimsync.me/u/…"])',
  },
  {
    id: 'events',
    call: 'swimsync.events(program)',
    does: 'Lists a built-in high school program\'s numbered events. The words are high-school; girls, boys, girls-first or boys-first; diving or no-diving; and jv-first, varsity-first or varsity-only. iowa-girls-dual and iowa-boys-dual name Iowa\'s usual two. Other meets use the host\'s own event list.',
    returns: 'One line per event: Event 1 Girls 200 Yard Medley Relay Junior Varsity, and so on.',
    example: "return swimsync.events('high-school girls diving jv-first')",
  },
  {
    id: 'build',
    call: 'swimsync.build(lineup)',
    does: `Checks the lineup: event limits, names against the roster, relays short a swimmer, times that look wrong. If it passes, it makes the entries zip to import into Meet Manager and stores it for ${HOURS} hours. A PROBLEM stops the build and says what would fix it; a WARNING doesn't stop it.`,
    returns: 'A download link and the readback, read from the zip itself. Or the problems, and no file.',
    example: 'return swimsync.build(`MEET: Lincoln Dual\nDATE: 2026-12-12\n…`)',
  },
  {
    id: 'upload',
    call: 'swimsync.upload()',
    does: `Makes a link where the coach uploads a meet file (.zip or .hy3, several at once is fine) from a phone or computer. When they've uploaded it, pass the same link to read or roster. It works for ${HOURS} hours.`,
    returns: 'The upload link.',
    example: 'return swimsync.upload()',
  },
];

const KIND = (t: (typeof SEPARATE_TOOLS)[number]) => (t.annotations.readOnlyHint ? 'Read-only' : t.name === 'build' ? 'Makes a file' : 'Makes a link');

export function docs(origin: string, version: string): Response {
  const curl = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'swimsync', arguments: { code: "return swimsync.events('high-school girls diving jv-first')" } } });
  return page(
    TITLE,
    `<nav class="crumbs"><a href="/">Home</a> / Docs</nav>
<h1>The SwimSync MCP server</h1>
<p class="lede">SwimSync is a remote MCP server: a tool your AI app connects to, so the AI can build the entries file you import into Hy-Tek Meet Manager. This page explains how it works and lists everything it can do. To set it up, see <a href="/help">Help</a>.</p>

<dl class="kv">
<div><dt>Address</dt><dd><code>${esc(origin)}/mcp</code></dd></div>
<div><dt>Transport</dt><dd>Streamable HTTP (MCP 2025-06-18)</dd></div>
<div><dt>Sign-in</dt><dd>None</dd></div>
<div><dt>Tools</dt><dd>One: <code>swimsync</code></dd></div>
<div><dt>Version</dt><dd>${esc(version)}, listed in the <a href="${REGISTRY_URL}">MCP Registry</a> as <code>${REGISTRY_NAME}</code></dd></div>
<div><dt>Source</dt><dd><a href="${SOURCE}">${SOURCE.replace('https://', '')}</a> (MIT)</dd></div>
</dl>

<h2>How it works</h2>
<p>Many MCP servers give the AI a menu of tools, one for each action. SwimSync gives it one tool, <code>swimsync</code>, which takes a short JavaScript program. The AI writes a few lines that call SwimSync's functions, SwimSync runs them in a sealed sandbox, and whatever the program returns goes back to the AI.</p>
<div class="code"><div class="term-bar"><span>what the AI sends</span><span>→ the events, as text</span></div><pre>return swimsync.events('high-school girls diving jv-first')</pre></div>
<p>Why one tool:</p>
<ul>
<li><b>Less to read.</b> An AI app reads every tool's description before it starts. One description with six functions is shorter than six tools.</li>
<li><b>Fewer round trips.</b> Reading an uploaded file, changing the lineup and building the new file can happen in one call instead of three.</li>
<li><b>Mistakes come back as text.</b> If the AI calls a function wrongly, the result says what to fix, and the AI tries again.</li>
</ul>
<p>The idea is often called code mode. <a href="https://blog.cloudflare.com/code-mode/">Cloudflare</a> and <a href="https://www.anthropic.com/engineering/code-execution-with-mcp">Anthropic</a> have both written about it.</p>

<h2>The sandbox</h2>
<p>The code runs in QuickJS, a small JavaScript engine compiled to WebAssembly, inside a Cloudflare Worker. Each run gets a fresh, empty runtime.</p>
<div class="scroll"><table><thead><tr><th>Limit</th><th>Each run</th></tr></thead><tbody>
<tr><td>Reach</td><td>Only the <code>swimsync</code> functions and <code>console.log</code>. No network, no files, no clock.</td></tr>
<tr><td>Time</td><td>${LIMITS.ms / 1000} seconds</td></tr>
<tr><td>Function calls</td><td>${LIMITS.calls} calls to <code>swimsync</code> functions</td></tr>
<tr><td>Code</td><td>Up to 500,000 characters</td></tr>
<tr><td>Result</td><td>Up to ${n(LIMITS.resultChars)} characters, plus up to ${n(LIMITS.logChars)} of console output</td></tr>
<tr><td>Memory</td><td>Capped. Code that runs out stops with an error.</td></tr>
</tbody></table></div>

<h2>Functions</h2>
<p>Every function returns text. A <b>file</b> is a link from <code>upload</code> or <code>build</code>, passed exactly as you got it, or a .hy3 file's text. When a function can't do what was asked, the result is marked as an error and says what would fix it, like an expired link or a file it can't read.</p>
${FUNCTIONS.map((f) => `<h3 id="${f.id}"><code>${esc(f.call)}</code></h3>
<p>${esc(f.does)}</p>
<p><b>Returns:</b> ${esc(f.returns)}</p>
<pre>${esc(f.example)}</pre>`).join('\n')}

<h2>The lineup</h2>
<p>The AI writes a plain lineup, one line per item, and <code>build</code> turns it into the file. The AI never writes Meet Manager's columns or checksums. The full format is in <code>guide()</code>, which the AI reads first.</p>
<div class="code"><div class="term-bar"><span>lineup</span><span>→ Meet Entries-….zip</span></div><pre><span class="k">MEET:</span> Lincoln Dual
<span class="k">DATE:</span> 2026-12-12
<span class="k">COURSE:</span> Y
<span class="k">TEAM:</span> RIVR | Riverside High School
<span class="k">PROGRAM:</span> high-school girls diving jv-first
<span class="k">SWIMMER:</span> Baseline, Josie | F | 11
<span class="k">ENTRY:</span> 5 | Baseline, Josie | 2:44.02
<span class="k">RELAY:</span> 1 | A | Baseline, Josie / Bootstrap, Naomi / Tensor, Ada / Vector, Mia | 2:20.33</pre></div>

<h2>Links and files</h2>
<dl class="kv">
<div><dt>Download page</dt><dd><code>/f/…</code> from <code>build</code>: the zip to import, and the readback to check against your notes.</dd></div>
<div><dt>Upload page</dt><dd><code>/u/…</code> from <code>upload</code>: the coach picks a .zip or .hy3, up to 2 MB in all.</dd></div>
<div><dt>Storage</dt><dd>${HOURS} hours, then deleted. Each file is encrypted with a key that's only in its link.</dd></div>
<div><dt>Logs</dt><dd>None. See <a href="/privacy">Privacy</a>.</dd></div>
</dl>

<h2>One tool per operation: /chatgpt</h2>
<p><code>${esc(origin)}/chatgpt</code> offers the same six functions as six separate tools. It's the version made for ChatGPT's app directory, where we plan to list SwimSync. Use <code>/mcp</code> unless your app needs one tool per operation.</p>
<div class="scroll"><table><thead><tr><th>Tool</th><th>Kind</th><th>What it does</th></tr></thead><tbody>
${SEPARATE_TOOLS.map((t) => `<tr><td><a href="#${t.name}">${t.name}</a></td><td>${KIND(t)}</td><td>${esc(t.description)}</td></tr>`).join('\n')}
</tbody></table></div>
<p class="small">None of the tools reach the open web, and none change or delete anything you own: build and upload each make something new that expires in ${HOURS} hours.</p>

<h2>Without the server</h2>
<p>The same functions run as a command, <code>swimsync</code>, in an AI's own code sandbox, with nothing sent anywhere. See the <a href="${SOURCE}#readme">README</a>.</p>

<h2>Try it</h2>
<p>Any MCP client can connect to <code>${esc(origin)}/mcp</code>. To see a result without one:</p>
<pre>curl ${esc(origin)}/mcp \\
  -H 'Content-Type: application/json' \\
  -H 'Accept: application/json, text/event-stream' \\
  -d '${esc(curl)}'</pre>

<h2>Help</h2>
<p>Email <a href="mailto:${SUPPORT}">${SUPPORT}</a>, or open an issue on <a href="${SOURCE}/issues">GitHub</a>.</p>`,
    {
      meta: { title: TITLE, description: DESCRIPTION, path: '/docs', type: 'article' },
      data: [techArticle(TITLE, DESCRIPTION, '/docs'), breadcrumbs([['Home', '/'], ['Docs', '/docs']])],
    },
  );
}
