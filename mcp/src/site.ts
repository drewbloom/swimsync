/**
 * swimsync.me's own pages: home, help, privacy and terms, and the frame every
 * page shares, including the download and upload pages in app.ts.
 */
import { HOURS } from './store.ts';
import { ICON_ICO, ICON_PNG, ICON_SVG } from './icon.ts';

export const SOURCE = 'https://github.com/drewbloom/swimsync';
export const SUPPORT = 'support@swimsync.me';
const UPDATED = 'December 5, 2026';

export const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const STYLE = `
:root{color-scheme:light dark;--bg:#fbfbf9;--surface:#f1f4f6;--ink:#14202b;--muted:#56626d;--line:#dde3e8;--line-strong:#c2ccd4;--accent:#0a5fb4;--tint:#e5effa;--ok:#1b7a4c;--warn:#a8520a;
--code-bg:#0e1923;--code-bar:#15222e;--code-line:#253949;--code-ink:#d6e2eb;--code-muted:#7d92a4;--code-key:#7cc4ff;--code-ok:#7fdcaa;--code-accent:#ffb454;
--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--sans:system-ui,-apple-system,"Segoe UI",sans-serif}
@media (prefers-color-scheme:dark){:root{--bg:#0c131a;--surface:#121c25;--ink:#e2e9ef;--muted:#95a5b3;--line:#21303c;--line-strong:#33475a;--accent:#6fb6ff;--tint:#13283c;--ok:#6fd39f;--warn:#f0a35c}}
*{box-sizing:border-box}
body{background:var(--bg);color:var(--ink);font:16px/1.6 var(--sans);max-width:48rem;margin:0 auto;padding:1.25rem 1rem 3rem}
a{color:var(--accent)}
h1{font-size:1.9rem;line-height:1.2;margin:.75rem 0 .75rem;overflow-wrap:anywhere;letter-spacing:-.01em}
h2{font-size:1.15rem;margin:2.5rem 0 .75rem}
p{margin:.75rem 0}
code{font-family:var(--mono);font-size:.9em}
.lede{font-size:1.125rem;color:var(--muted);max-width:40rem}
.small{color:var(--muted);font-size:.875rem}
pre{background:var(--surface);border:1px solid var(--line);padding:1rem;border-radius:8px;overflow-x:auto;font:.8rem/1.5 var(--mono)}
.button{display:inline-block;background:var(--accent);color:var(--bg);border:0;border-radius:8px;padding:.75rem 1.25rem;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}
.nav{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem 1.25rem;padding-bottom:1rem;border-bottom:1px solid var(--line);font-size:.9rem}
.nav .brand{font-family:var(--mono);font-weight:700;color:var(--ink);text-decoration:none;margin-right:auto}
.nav .brand span{color:var(--accent)}
.nav a:not(.brand){color:var(--muted);text-decoration:none}.nav a:not(.brand):hover{color:var(--ink)}
.foot{margin-top:3.5rem;padding-top:1rem;border-top:1px solid var(--line);color:var(--muted);font-size:.85rem}
.foot a{color:var(--muted)}
.sig{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;margin-top:1.75rem;font:.9rem var(--mono)}
.method{padding:.2em .55em;border-radius:5px;font-weight:700;font-size:.75rem;letter-spacing:.06em;background:var(--tint);color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 35%,transparent)}
.path{overflow-wrap:anywhere}
.term{margin-top:1.75rem;border:1px solid var(--code-line);border-radius:10px;overflow:hidden;background:var(--code-bg);font-size:.92rem;line-height:1.6}
.term-bar{display:flex;align-items:center;gap:.6rem;padding:.6rem .9rem;border-bottom:1px solid var(--code-line);background:var(--code-bar);color:var(--code-muted);font:.75rem var(--mono)}
.dots{display:inline-flex;gap:.35rem}.dots i{width:.5rem;height:.5rem;border-radius:9px;background:var(--code-line)}.dots i:first-child{background:var(--code-accent)}
.term-body{display:grid;padding:1.25rem 1.25rem 1.4rem;color:var(--code-ink)}
.ghost,.live{grid-area:1/1;min-width:0}.ghost{visibility:hidden}
.ln{display:block;margin-top:.55rem;overflow-wrap:anywhere}.ln:first-child{margin-top:0}
.who{display:inline-block;min-width:3.6rem;font:600 .72rem var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--code-muted)}
.coach .who{color:var(--code-accent)}.ai .who{color:var(--code-key)}
.call{font-family:var(--mono);font-size:.82rem;color:var(--code-key);padding-left:3.6rem}
.out{font-family:var(--mono);font-size:.82rem;color:var(--code-muted);padding-left:3.6rem}
.out.ok{color:var(--code-ok)}
.caret{display:inline-block;width:.5em;height:1.05em;margin-left:.1em;vertical-align:text-bottom;background:var(--code-accent);animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.caret{animation:none}}
.kv{margin:0;border-top:1px solid var(--line)}
.kv div{display:grid;gap:.15rem;padding:.85rem 0;border-bottom:1px solid var(--line)}
.kv dt{font:.85rem var(--mono);color:var(--accent)}
.kv dd{margin:0;max-width:38rem}
@media (min-width:40rem){.kv div{grid-template-columns:11rem 1fr;gap:1.25rem;align-items:baseline}}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:.92rem;text-align:left}
th{font:600 .72rem var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding:.6rem .75rem;border-bottom:1px solid var(--line-strong);white-space:nowrap}
td{padding:.75rem;border-bottom:1px solid var(--line);vertical-align:top}
td:first-child{font-family:var(--mono);font-weight:600;color:var(--accent);white-space:nowrap}
.tag{font:.68rem var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}.tag.w{color:var(--warn)}
.callout{display:grid;gap:.35rem;margin:1.25rem 0;padding:1rem 1.25rem;border:1px solid var(--line);border-left:3px solid var(--ok);border-radius:8px;background:var(--surface)}
.callout b{font:700 .72rem var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ok)}
.callout p{margin:0;color:var(--muted)}
.callout.warn{border-left-color:var(--warn)}.callout.warn b{color:var(--warn)}
.code{border:1px solid var(--code-line);border-radius:10px;overflow:hidden;background:var(--code-bg)}
.code .term-bar{justify-content:space-between}
.code pre{margin:0;border:0;border-radius:0;background:none;color:var(--code-ink);padding:1rem 1.25rem;font-size:.8rem;line-height:1.75}
.code .k{color:var(--code-key)}.code .c{color:var(--code-muted)}
ol.steps{padding-left:1.25rem}ol.steps li{margin:.4rem 0}
`;

export interface PageOptions {
  status?: number;
  /** Site pages are for anyone to find; download and upload pages aren't. */
  index?: boolean;
  script?: string;
}

export function page(title: string, body: string, options: PageOptions = {}): Response {
  const { status = 200, index = false, script } = options;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="SwimSync: have Claude or ChatGPT build the entries file you import into Hy-Tek Meet Manager. Free and open source.">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon.png">
<style>${STYLE}</style></head><body>
<nav class="nav"><a class="brand" href="/">swim<span>sync</span></a><a href="/help">Help</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="${SOURCE}">GitHub</a></nav>
${body}
<footer class="foot">Free and open source (MIT) · <a href="${SOURCE}">Source</a> · <a href="mailto:${SUPPORT}">${SUPPORT}</a><br>SwimSync isn't made by or affiliated with Hy-Tek. Meet Manager and Team Manager are Hy-Tek's.</footer>
${script ? `<script>${script}</script>` : ''}</body></html>`;
  const headers: Record<string, string> = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': index ? 'public, max-age=300' : 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
  };
  if (!index) headers['X-Robots-Tag'] = 'noindex';
  return new Response(html, { status, headers });
}

// The home page's chat plays itself line by line, then starts again. With reduced motion, it just shows.
const PLAY = `(() => {
  const ghost = document.querySelector('.ghost'), live = document.querySelector('.live');
  if (!ghost || !live) return;
  const lines = [...ghost.children];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const caret = document.createElement('span'); caret.className = 'caret';
  (async function play() {
    for (;;) {
      live.textContent = '';
      for (const line of lines) {
        const copy = line.cloneNode(true);
        const typed = line.classList.contains('coach') ? copy.querySelector('.say') : null;
        if (typed) {
          const text = typed.textContent; typed.textContent = '';
          live.append(copy); typed.after(caret);
          for (let i = 0; i < text.length; i++) { typed.textContent += text[i]; await wait(22); }
          await wait(500);
        } else {
          await wait(line.classList.contains('ai') ? 700 : 550);
          live.append(copy); copy.append(caret);
        }
      }
      await wait(5000);
    }
  })();
})();`;

export function home(origin: string): Response {
  const chat = `
<span class="ln coach"><span class="who">Coach</span> <span class="say">Here's my lineup for Saturday's dual with Lincoln (photo). Use last week's meet for seed times.</span></span>
<span class="ln ai"><span class="who">AI</span> Upload last week's meet file here and I'll pull everyone's best times.</span>
<span class="ln call">swimsync.roster(["swimsync.me/u/…"])</span>
<span class="ln out">18 swimmers · best times for 61 swims</span>
<span class="ln call">swimsync.build(lineup)</span>
<span class="ln out ok">✓ Built "Meet Entries-Lincoln Dual-12Dec2026-001.zip" · 38 entries · 6 relays</span>
<span class="ln ai"><span class="who">AI</span> Here's your file: swimsync.me/f/… Check the readback on that page against your notes, then import it.</span>`;
  return page(
    'SwimSync: meet entries, built by your AI',
    `<div class="sig"><span class="method">MCP</span><span class="path">${esc(origin)}/mcp</span></div>
<h1>Meet entries, built by your AI.</h1>
<p class="lede">Tell Claude or ChatGPT who swims what. SwimSync checks the lineup and builds the entries file you import into Hy-Tek Meet Manager. No retyping, no account, no cost.</p>
<div class="term" aria-label="An example chat"><div class="term-bar"><span class="dots"><i></i><i></i><i></i></span>chat with your AI</div>
<div class="term-body"><div class="ghost" aria-hidden="true">${chat}</div><div class="live">${chat}</div></div></div>

<h2>Add it to your AI</h2>
<dl class="kv">
<div><dt>Claude</dt><dd>Settings → Connectors → Add custom connector. Paste <code>${esc(origin)}/mcp</code>.</dd></div>
<div><dt>ChatGPT</dt><dd>Settings → Apps → add an app or connector by URL. Paste <code>${esc(origin)}/mcp</code>.</dd></div>
<div><dt>Then</dt><dd>Ask: “Use SwimSync to build my entries for Saturday's meet,” and share your lineup however you have it: typed, a spreadsheet, or a photo of your notes.</dd></div>
</dl>
<p class="small">More detail, other apps and example prompts: <a href="/help">Help</a>.</p>

<h2>What your AI can do with it</h2>
<div class="scroll"><table><thead><tr><th>Function</th><th>What it does</th></tr></thead><tbody>
<tr><td>guide</td><td>Teaches the AI the lineup format, the event programs and the entry limits.</td></tr>
<tr><td>read</td><td>Opens an existing meet file as a lineup, to change it or reuse its roster.</td></tr>
<tr><td>roster</td><td>Merges past meet files into one roster with each swimmer's best times, for seed times.</td></tr>
<tr><td>events</td><td>Lists a built-in high school program's numbered events.</td></tr>
<tr><td>build <span class="tag w">makes a file</span></td><td>Checks the lineup and, if it passes, makes the entries zip with a readback of what's in it.</td></tr>
<tr><td>upload <span class="tag w">makes a link</span></td><td>Gives you a link to upload a meet file from your phone or computer.</td></tr>
</tbody></table></div>

<h2>What the AI writes</h2>
<p>A plain lineup, one line per thing. SwimSync turns it into the file, so the AI never writes Meet Manager's columns itself.</p>
<div class="code"><div class="term-bar"><span>lineup.txt</span><span>→ Meet Entries-….zip</span></div><pre><span class="k">MEET:</span> Lincoln Dual
<span class="k">DATE:</span> 2026-12-12
<span class="k">COURSE:</span> Y
<span class="k">TEAM:</span> RIVR | Riverside High School
<span class="k">PROGRAM:</span> high-school girls diving jv-first
<span class="k">SWIMMER:</span> Baseline, Josie | F | 11
<span class="k">ENTRY:</span> 5 | Baseline, Josie | 2:44.02
<span class="k">RELAY:</span> 1 | A | Baseline, Josie / Bootstrap, Naomi / Tensor, Ada / Vector, Mia | 2:20.33
<span class="c"># …one line per swimmer, entry and relay</span></pre></div>

<div class="callout"><b>Your data</b><p>We don't want it, and we do nothing with it. No accounts, no logs, no tracking. Files you build or upload are kept encrypted for ${HOURS} hours so you can download them, then deleted. <a href="/privacy">Privacy</a></p></div>
<div class="callout warn"><b>Check before you import</b><p>AI makes mistakes. Every file comes with a readback, read from the zip itself, so you can check each entry against your notes. Try a new file on a copy of your meet first.</p></div>
<p class="small">Everything swimsync.me runs is open source: <a href="${SOURCE}">${SOURCE.replace('https://', '')}</a>.</p>`,
    { index: true, script: PLAY },
  );
}

export function help(origin: string): Response {
  return page(
    'SwimSync help',
    `<h1>Help</h1>
<p class="lede">SwimSync works inside the AI app you already use. Add it once, then ask for your entries.</p>

<h2>Add it</h2>
<dl class="kv">
<div><dt>Claude</dt><dd>On claude.ai or the Claude app: Settings → Connectors → Add custom connector. Name it SwimSync and paste <code>${esc(origin)}/mcp</code>. Your plan has to allow custom connectors.</dd></div>
<div><dt>ChatGPT</dt><dd>Settings → Apps. Add an app or connector by URL (your plan may need developer mode turned on first) and paste <code>${esc(origin)}/mcp</code>.</dd></div>
<div><dt>Other apps</dt><dd>Any app that connects to remote MCP servers can use <code>${esc(origin)}/mcp</code>. There's no sign-in.</dd></div>
</dl>

<h2>Ask for what you need</h2>
<ol class="steps">
<li>“Here's my lineup for Saturday's dual meet. Build the entries file for Meet Manager.” Paste it, attach a spreadsheet, or send a photo of your notes.</li>
<li>“I'll upload last week's meet file. Make me a roster with everyone's best times.”</li>
<li>“What events are in a high school girls meet with diving, JV first?”</li>
</ol>
<p>The AI asks for anything the file needs that you haven't given it, like the meet's date, your team code or the host's event numbers.</p>

<h2>Using the file</h2>
<ol class="steps">
<li>Open the download link the AI gives you and download the zip.</li>
<li>Read the readback on that page against your notes. It's read from the zip itself, so it shows exactly what's in the file.</li>
<li>Import the zip in Meet Manager as you would any team's entries, or send it to the meet's host. The first time, try it on a copy of your meet.</li>
</ol>

<h2>If something goes wrong</h2>
<dl class="kv">
<div><dt>Link expired</dt><dd>Download and upload links work for ${HOURS} hours. Ask the AI to build the file again, or for a new upload link.</dd></div>
<div><dt>Entries in the wrong events</dt><dd>The event numbers have to match the host's meet. Give the AI the host's event list or meet file and ask it to rebuild.</dd></div>
<div><dt>The AI can't open your file</dt><dd>Ask it for an upload link and upload the .zip or .hy3 there. SwimSync reads Meet Manager and Team Manager exports.</dd></div>
<div><dt>Anything else</dt><dd>Email <a href="mailto:${SUPPORT}">${SUPPORT}</a>, or open an issue on <a href="${SOURCE}/issues">GitHub</a>. Please don't send swimmers' names or files unless we ask.</dd></div>
</dl>

<h2>For developers</h2>
<dl class="kv">
<div><dt>${esc(origin)}/mcp</dt><dd>One tool, <code>swimsync</code>, that runs JavaScript in a sandbox. The code can call only the six functions above. Fewer round trips for the AI.</dd></div>
<div><dt>${esc(origin)}/chatgpt</dt><dd>The same six functions as six separate tools, for apps that want one tool per operation.</dd></div>
<div><dt>Offline</dt><dd>The same tool runs as a command in an AI's own sandbox, with nothing sent anywhere. See the <a href="${SOURCE}">README</a>.</dd></div>
</dl>`,
    { index: true },
  );
}

export function privacy(): Response {
  return page(
    'SwimSync privacy',
    `<h1>Privacy</h1>
<div class="callout"><b>The short version</b><p>We don't want your data, and we do nothing with it. SwimSync builds the file you asked for, keeps it ${HOURS} hours so you can download it, then deletes it.</p></div>
<dl class="kv">
<div><dt>What we receive</dt><dd>Only what your AI app sends to build your file: lineups and meet files. These can include swimmers' names, genders, ages or birth dates, grades and times.</dd></div>
<div><dt>What we keep</dt><dd>The files you build or upload, encrypted, for ${HOURS} hours. Then they're deleted. Only someone with the link can open them.</dd></div>
<div><dt>Logs</dt><dd>None. Request logging is turned off.</dd></div>
<div><dt>Accounts, cookies, tracking</dt><dd>None.</dd></div>
<div><dt>Sharing</dt><dd>None. We never sell your data, share it, or use it to train AI.</dd></div>
<div><dt>Hosting</dt><dd>SwimSync runs on Cloudflare. Like any web host, Cloudflare handles your IP address to deliver the site. See <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare's privacy policy</a>.</dd></div>
<div><dt>Your AI app</dt><dd>Your chat is between you and the app you use, like Claude or ChatGPT. Its own privacy policy covers it.</dd></div>
<div><dt>Children</dt><dd>Meet files often name swimmers under 18. We use them only to build the file you asked for, and delete them after ${HOURS} hours.</dd></div>
<div><dt>Check it yourself</dt><dd>Everything swimsync.me runs is open source: <a href="${SOURCE}">${SOURCE.replace('https://', '')}</a>.</dd></div>
<div><dt>Questions</dt><dd><a href="mailto:${SUPPORT}">${SUPPORT}</a></dd></div>
</dl>
<p class="small">Updated ${UPDATED}. If this changes, we'll update this page and its date.</p>`,
    { index: true },
  );
}

export function terms(): Response {
  return page(
    'SwimSync terms',
    `<h1>Terms</h1>
<dl class="kv">
<div><dt>Free</dt><dd>SwimSync is free to use, and its code is open source under the MIT license.</dd></div>
<div><dt>As is</dt><dd>It's provided as is, with no warranty. To the extent the law allows, we aren't liable for any loss from using it.</dd></div>
<div><dt>Check your file</dt><dd>You're responsible for the entries you submit. Check the readback against your notes before you import a file or send it to a host.</dd></div>
<div><dt>Use it fairly</dt><dd>Use it for meet entries. Don't try to break, overload or misuse it, and only upload files you're allowed to share.</dd></div>
<div><dt>Not Hy-Tek</dt><dd>SwimSync isn't made by or affiliated with Hy-Tek. Meet Manager and Team Manager are Hy-Tek's.</dd></div>
<div><dt>Changes</dt><dd>We may change SwimSync, or stop running it, at any time.</dd></div>
<div><dt>Privacy</dt><dd>See <a href="/privacy">Privacy</a>.</dd></div>
<div><dt>Questions</dt><dd><a href="mailto:${SUPPORT}">${SUPPORT}</a></dd></div>
</dl>
<p class="small">Updated ${UPDATED}.</p>`,
    { index: true },
  );
}

export function icon(kind: 'svg' | 'png' | 'ico'): Response {
  const cache = { 'Cache-Control': 'public, max-age=86400' };
  if (kind === 'svg') return new Response(ICON_SVG, { headers: { 'Content-Type': 'image/svg+xml', ...cache } });
  const [data, type] = kind === 'png' ? [ICON_PNG, 'image/png'] : [ICON_ICO, 'image/x-icon'];
  return new Response(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': type, ...cache } });
}
