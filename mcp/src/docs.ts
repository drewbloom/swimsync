/**
 * swimsync.me/docs: the MCP server's documentation on one page, with a sidebar
 * of its sections. Each function and each /chatgpt tool is collapsed until
 * opened. The limits and the /chatgpt tools come from the code, so the page
 * can't drift from what the server does.
 */
import { breadcrumbs, esc, REGISTRY_NAME, REGISTRY_URL, SOURCE, SUPPORT, techArticle } from './seo.ts';
import { LIMITS } from './sandbox.ts';
import { page } from './site.ts';
import { HOURS } from './store.ts';
import { SEPARATE_TOOLS } from './tool.ts';

const TITLE = 'SwimSync MCP server documentation';
const DESCRIPTION = 'How the SwimSync MCP server works: one tool that runs a short JavaScript program in a sandbox, its limits, and each function it offers.';
const n = (x: number) => x.toLocaleString('en-US');

interface Fn {
  id: string;
  call: string;
  /** What it does, in a few words: shown while it's collapsed. */
  short: string;
  body: string;
  args: [name: string, what: string][];
  returns: string;
  example: string;
}

/** The functions, in the order an AI usually meets them. HTML in body, args and returns. */
const FUNCTIONS: Fn[] = [
  {
    id: 'guide',
    call: 'swimsync.guide()',
    short: 'The instructions the AI reads first.',
    body: "Returns the full instructions for using SwimSync: the lineup format, where a meet's events come from, the entry limits, and how to work with the coach. The tool's description tells the AI to call it first.",
    args: [],
    returns: 'Text.',
    example: 'return swimsync.guide()',
  },
  {
    id: 'read',
    call: 'swimsync.read(file, team?)',
    short: 'Opens a meet file as a lineup.',
    body: 'Reads a .zip or .hy3 exported from Meet Manager or Team Manager and returns it as a lineup. Use it to change an existing entries file or to reuse its roster.',
    args: [
      ['file', 'A link from <code>upload</code> or <code>build</code>, or the text of a .hy3 file.'],
      ['team', 'Optional. The team\'s code, when the file holds more than one team. Without it, <code>read</code> shows the first team and names the others.'],
    ],
    returns: 'The file as lineup text, ready to edit and pass to <code>build</code>.',
    example: 'return swimsync.read("https://swimsync.me/u/…")',
  },
  {
    id: 'roster',
    call: 'swimsync.roster(files, team?)',
    short: 'Merges past meets into one roster with best times.',
    body: "Reads up to 10 past meet files and returns one roster, with each swimmer's best time in each event. The AI uses those times as seed times.",
    args: [
      ['files', 'A list of up to 10 files: links from <code>upload</code>, or the text of .hy3 files.'],
      ['team', 'Optional. The team\'s code, when the files hold more than one team.'],
    ],
    returns: "A <code>SWIMMER</code> line for each swimmer, then each swimmer's best time in each event, one per line.",
    example: 'return swimsync.roster(["https://swimsync.me/u/…"])',
  },
  {
    id: 'events',
    call: 'swimsync.events(program)',
    short: "Lists a built-in high school program's events.",
    body: "Returns the numbered events for a standard high school meet. Other meets, like college, club, Masters and summer league, use the host's event list instead.",
    args: [
      ['program', 'Words that pick the program: <code>high-school</code>; <code>girls</code>, <code>boys</code>, <code>girls-first</code> or <code>boys-first</code>; <code>diving</code> or <code>no-diving</code>; and <code>jv-first</code>, <code>varsity-first</code> or <code>varsity-only</code>. <code>iowa-girls-dual</code> and <code>iowa-boys-dual</code> are shortcuts for Iowa\'s standard duals.'],
    ],
    returns: 'One line per event, like <code>Event 1 Girls 200 Yard Medley Relay Junior Varsity</code>.',
    example: "return swimsync.events('high-school girls diving jv-first')",
  },
  {
    id: 'build',
    call: 'swimsync.build(lineup)',
    short: 'Checks a lineup and makes the entries zip.',
    body: `Checks the lineup for event limits, names missing from the roster, relays short a swimmer, and times that look wrong. If it passes, <code>build</code> makes the entries zip and stores it for ${HOURS} hours. A <code>PROBLEM</code> stops the build and says what would fix it. A <code>WARNING</code> doesn't stop it.`,
    args: [['lineup', 'The lineup as text. See <a href="#lineup">The lineup</a>.']],
    returns: 'A download link and the readback, which is read from the zip itself. If the lineup fails, the problems and no file.',
    example: 'return swimsync.build(`MEET: Lincoln Dual\nDATE: 2026-12-12\n…`)',
  },
  {
    id: 'upload',
    call: 'swimsync.upload()',
    short: 'Makes a link where the coach uploads a meet file.',
    body: `Returns a link to a page where the coach uploads a .zip or .hy3 from a phone or computer, several at once if needed. Afterward, the AI passes the same link to <code>read</code> or <code>roster</code>. The link works for ${HOURS} hours.`,
    args: [],
    returns: 'The upload link.',
    example: 'return swimsync.upload()',
  },
];

const KIND = (t: (typeof SEPARATE_TOOLS)[number]) => (t.annotations.readOnlyHint ? 'Read-only' : t.name === 'build' ? 'Makes a file' : 'Makes a link');

const argList = (args: [string, string][]) =>
  args.length ? `<dl class="args">${args.map(([name, what]) => `<div><dt><code>${name}</code></dt><dd>${what}</dd></div>`).join('')}</dl>` : '<p>None.</p>';

const fnBlock = (f: Fn) => `<details id="${f.id}"><summary><code>${esc(f.call)}</code><span>${esc(f.short)}</span></summary>
<p>${f.body}</p>
<h4>Arguments</h4>
${argList(f.args)}
<h4>Returns</h4>
<p>${f.returns}</p>
<h4>Example</h4>
<pre>${esc(f.example)}</pre>
</details>`;

const toolBlock = (t: (typeof SEPARATE_TOOLS)[number]) => {
  const props = t.inputSchema.properties as Record<string, { description?: string }>;
  const required = new Set(t.inputSchema.required);
  const args = Object.entries(props).map(([name, p]): [string, string] => [name, `${required.has(name) ? '' : 'Optional. '}${esc(p.description ?? '')}`]);
  const a = t.annotations;
  return `<details id="tool-${t.name}"><summary><code>${t.name}</code><span>${esc(t.title)}</span><span class="tag${a.readOnlyHint ? '' : ' w'}">${KIND(t)}</span></summary>
<p>${esc(t.description)}</p>
<h4>Arguments</h4>
${argList(args)}
<h4>Annotations</h4>
<p><code>readOnlyHint: ${a.readOnlyHint}</code> · <code>destructiveHint: ${a.destructiveHint}</code> · <code>openWorldHint: ${a.openWorldHint}</code></p>
<p class="small">Same as <a href="#${t.name}"><code>swimsync.${t.name}</code></a>.</p>
</details>`;
};

/** The sidebar: [id, label, children]. */
const TOC: [string, string, [string, string][]?][] = [
  ['overview', 'Overview'],
  ['how-it-works', 'How it works'],
  ['why-one-tool', 'Why one tool'],
  ['sandbox', 'The sandbox'],
  ['functions', 'Functions', FUNCTIONS.map((f) => [f.id, f.id])],
  ['lineup', 'The lineup'],
  ['links', 'Links and files'],
  ['chatgpt', 'The /chatgpt tools'],
  ['offline', 'Without the server'],
  ['try-it', 'Try it'],
  ['help', 'Help'],
];

const tocHtml = () => `<nav class="toc" aria-label="On this page"><p>On this page</p><ul>${TOC.map(([id, label, kids]) =>
  `<li><a href="#${id}">${esc(label)}</a>${kids ? `<ul>${kids.map(([k, l]) => `<li><a href="#${k}"><code>${esc(l)}</code></a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></nav>`;

const DOCS_STYLE = `<style>
body.wide{max-width:72rem}
.docs{display:block}
.toc{border:1px solid var(--line);border-radius:8px;padding:.75rem 1rem;margin:1rem 0;font-size:.9rem}
.toc p{margin:0 0 .4rem;font-weight:600;color:var(--muted);font-size:.75rem;letter-spacing:.06em;text-transform:uppercase}
.toc ul{list-style:none;margin:0;padding:0;columns:2;column-gap:1.5rem}
.toc ul ul{columns:1;padding-left:.85rem;margin:.15rem 0 .3rem}
.toc li{break-inside:avoid;margin:.15rem 0}
.toc a{color:var(--muted);text-decoration:none}
.toc a:hover,.toc a.on{color:var(--accent)}
.toc a.on{font-weight:600}
@media (min-width:60rem){
.docs{display:grid;grid-template-columns:12rem minmax(0,1fr);gap:3rem;align-items:start}
.toc{position:sticky;top:1rem;max-height:calc(100vh - 2rem);overflow:auto;border:0;padding:0;margin:2.25rem 0 0}
.toc ul{columns:1}
.docs main{max-width:46rem}
}
[id]{scroll-margin-top:1rem}
details{border:1px solid var(--line);border-radius:8px;margin:.5rem 0;background:var(--bg)}
details[open]{border-color:var(--line-strong)}
summary{cursor:pointer;padding:.65rem 1rem;display:flex;flex-wrap:wrap;align-items:baseline;gap:.25rem .9rem;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"▸";color:var(--muted);width:.8rem;flex:none}
details[open]>summary::before{content:"▾"}
summary code{font-weight:600;color:var(--accent)}
summary span{color:var(--muted);font-size:.9rem}
summary .tag{margin-left:auto}
details>:not(summary){margin-left:1rem;margin-right:1rem}
details>pre{margin-bottom:1rem}
details h4{font-size:.75rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:1rem 1rem .25rem}
.args{margin:.25rem 1rem}
.args div{display:grid;grid-template-columns:6rem 1fr;gap:.75rem;padding:.3rem 0;border-top:1px solid var(--line)}
.args dd{margin:0}
.expand{background:none;border:0;padding:0;font:inherit;font-size:.875rem;color:var(--accent);cursor:pointer}
</style>`;

// Opens a collapsed function when a link points into it, marks the sidebar's current section,
// and lets one button open or close every block in a list.
const SCRIPT = `(() => {
  const open = () => {
    const el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const d = el && el.closest('details');
    if (d) { d.open = true; el.scrollIntoView(); }
  };
  addEventListener('hashchange', open); open();
  for (const b of document.querySelectorAll('.expand')) b.addEventListener('click', () => {
    const all = [...document.querySelectorAll('#' + b.dataset.list + ' details')];
    const to = !all.every((d) => d.open);
    for (const d of all) d.open = to;
    b.textContent = to ? 'Collapse all' : 'Expand all';
  });
  const links = new Map([...document.querySelectorAll('.toc a')].map((a) => [a.getAttribute('href').slice(1), a]));
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting && links.has(e.target.id)) {
      for (const a of links.values()) a.classList.remove('on');
      links.get(e.target.id).classList.add('on');
    }
  }, { rootMargin: '0px 0px -70% 0px' });
  for (const id of links.keys()) { const el = document.getElementById(id); if (el) seen.observe(el); }
})();`;

export function docs(origin: string, version: string): Response {
  const curl = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'swimsync', arguments: { code: "return swimsync.events('high-school girls diving jv-first')" } } });
  return page(
    TITLE,
    `${DOCS_STYLE}
<nav class="crumbs"><a href="/">Home</a> / Docs</nav>
<div class="docs">
${tocHtml()}
<main>
<h1>SwimSync MCP server</h1>
<p class="lede">SwimSync is a remote MCP server. It gives a connected AI a set of functions for building Hy-Tek Meet Manager entries files. This page covers how it works, its limits, and each function. To add it to Claude or ChatGPT, see <a href="/help">Help</a>.</p>

<h2 id="overview">Overview</h2>
<dl class="kv">
<div><dt>Address</dt><dd><code>${esc(origin)}/mcp</code></dd></div>
<div><dt>Transport</dt><dd>Streamable HTTP (MCP 2025-06-18)</dd></div>
<div><dt>Sign-in</dt><dd>None</dd></div>
<div><dt>Tools</dt><dd>One: <code>swimsync</code></dd></div>
<div><dt>Version</dt><dd>${esc(version)}, listed in the <a href="${REGISTRY_URL}">MCP Registry</a> as <code>${REGISTRY_NAME}</code></dd></div>
<div><dt>Source</dt><dd><a href="${SOURCE}">${SOURCE.replace('https://', '')}</a> (MIT)</dd></div>
</dl>

<h2 id="how-it-works">How it works</h2>
<p>The server has one tool, <code>swimsync</code>, which takes a short JavaScript program. The AI writes the program, SwimSync runs it in a sandbox, and the program's return value goes back to the AI.</p>
<div class="code"><div class="term-bar"><span>what the AI sends</span><span>→ the events, as text</span></div><pre>return swimsync.events('high-school girls diving jv-first')</pre></div>
<p>The program can call the six <a href="#functions">functions</a> below and nothing else.</p>

<h2 id="why-one-tool">Why one tool</h2>
<ul>
<li><b>Less to read.</b> AI apps load every tool's description into the conversation. One tool with six functions is shorter than six tools.</li>
<li><b>Fewer calls.</b> One program can read an uploaded file, change the lineup and build the new file. Separate tools would take three calls.</li>
<li><b>Errors the AI can fix.</b> A bad call returns a message that says what to change, and the AI tries again.</li>
</ul>
<p>This design is called code mode. <a href="https://blog.cloudflare.com/code-mode/">Cloudflare</a> and <a href="https://www.anthropic.com/engineering/code-execution-with-mcp">Anthropic</a> have both written about it.</p>

<h2 id="sandbox">The sandbox</h2>
<p>Programs run in QuickJS, a small JavaScript engine compiled to WebAssembly, on Cloudflare Workers. Each run starts with a fresh, empty runtime.</p>
<div class="scroll"><table><thead><tr><th>Limit</th><th>Each run</th></tr></thead><tbody>
<tr><td>Access</td><td>The <code>swimsync</code> functions and <code>console.log</code> only. No network, files or clock.</td></tr>
<tr><td>Time</td><td>${LIMITS.ms / 1000} seconds</td></tr>
<tr><td>Function calls</td><td>${LIMITS.calls} calls to <code>swimsync</code> functions</td></tr>
<tr><td>Program size</td><td>500,000 characters</td></tr>
<tr><td>Output</td><td>${n(LIMITS.resultChars)} characters, plus ${n(LIMITS.logChars)} of console output</td></tr>
<tr><td>Memory</td><td>Capped. A program that runs out stops with an error.</td></tr>
</tbody></table></div>

<h2 id="functions">Functions</h2>
<p>Every <code>swimsync</code> function returns text. Arguments are text or files. A file argument is a link from <code>upload</code> or <code>build</code>, or the text of a .hy3 file. A function that makes a file returns a download link, and the AI passes that link to the coach.</p>
<p>When a function can't run, the result is marked as an error and says how to fix the input, like an expired link or a file it can't read.</p>
<p><button class="expand" data-list="fn-list" type="button">Expand all</button></p>
<div id="fn-list">
${FUNCTIONS.map(fnBlock).join('\n')}
</div>

<h2 id="lineup">The lineup</h2>
<p>The AI writes a plain lineup, one line per item. <code>build</code> turns it into the file, so the AI never writes Meet Manager's columns or checksums. The full format is in <code>guide()</code>.</p>
<div class="code"><div class="term-bar"><span>lineup</span><span>→ Meet Entries-….zip</span></div><pre><span class="k">MEET:</span> Lincoln Dual
<span class="k">DATE:</span> 2026-12-12
<span class="k">COURSE:</span> Y
<span class="k">TEAM:</span> RIVR | Riverside High School
<span class="k">PROGRAM:</span> high-school girls diving jv-first
<span class="k">SWIMMER:</span> Baseline, Josie | F | 11
<span class="k">ENTRY:</span> 5 | Baseline, Josie | 2:44.02
<span class="k">RELAY:</span> 1 | A | Baseline, Josie / Bootstrap, Naomi / Tensor, Ada / Vector, Mia | 2:20.33</pre></div>

<h2 id="links">Links and files</h2>
<dl class="kv">
<div><dt>Download page</dt><dd><code>/f/…</code> links come from <code>build</code>. The page has the zip to import and the readback to check against the coach's notes.</dd></div>
<div><dt>Upload page</dt><dd><code>/u/…</code> links come from <code>upload</code>. The coach picks a .zip or .hy3, up to 2 MB in all.</dd></div>
<div><dt>Storage</dt><dd>${HOURS} hours, then deleted. Each file is encrypted with a key that exists only in its link.</dd></div>
<div><dt>Logs</dt><dd>None. See <a href="/privacy">Privacy</a>.</dd></div>
</dl>

<h2 id="chatgpt">The /chatgpt tools</h2>
<p><code>${esc(origin)}/chatgpt</code> offers the same six functions as six separate tools, one per operation. It's the version made for ChatGPT's app directory, where we plan to list SwimSync. Use <code>/mcp</code> unless your app requires one tool per operation.</p>
<p><button class="expand" data-list="tool-list" type="button">Expand all</button></p>
<div id="tool-list">
${SEPARATE_TOOLS.map(toolBlock).join('\n')}
</div>
<p class="small">No tool reaches the open web, and none changes or deletes anything the user owns. <code>build</code> and <code>upload</code> each make something new that expires in ${HOURS} hours.</p>

<h2 id="offline">Without the server</h2>
<p>The same functions run as a command, <code>swimsync</code>, inside an AI's own code sandbox. Nothing is sent to swimsync.me. See the <a href="${SOURCE}#readme">README</a>.</p>

<h2 id="try-it">Try it</h2>
<p>Any MCP client can connect to <code>${esc(origin)}/mcp</code>. To see a result from the command line:</p>
<pre>curl ${esc(origin)}/mcp \\
  -H 'Content-Type: application/json' \\
  -H 'Accept: application/json, text/event-stream' \\
  -d '${esc(curl)}'</pre>

<h2 id="help">Help</h2>
<p>Email <a href="mailto:${SUPPORT}">${SUPPORT}</a>, or open an issue on <a href="${SOURCE}/issues">GitHub</a>.</p>
</main>
</div>`,
    {
      meta: { title: TITLE, description: DESCRIPTION, path: '/docs', type: 'article' },
      data: [techArticle(TITLE, DESCRIPTION, '/docs'), breadcrumbs([['Home', '/'], ['Docs', '/docs']])],
      script: SCRIPT,
      wide: true,
    },
  );
}
