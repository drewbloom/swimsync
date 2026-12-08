/**
 * Draws content/og.png, the 1200x630 card a link to swimsync.me shows when it's
 * shared. Run by hand when the card changes (it needs Edge or Chrome):
 *   node scripts/og.mjs [path to msedge.exe or chrome]
 * content.mjs then carries the PNG into src/content.gen.ts.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ICON_SVG } from '../src/icon.ts';

const out = fileURLToPath(new URL('../content/og.png', import.meta.url));
const browser = process.argv[2] ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden;background:#0c131a}
body{padding:48px;font-family:Consolas,ui-monospace,monospace;color:#d6e2eb}
.term{height:534px;border:2px solid #253949;border-radius:20px;background:#0e1923;overflow:hidden;display:flex;flex-direction:column}
.bar{display:flex;align-items:center;gap:14px;padding:18px 28px;background:#15222e;border-bottom:2px solid #253949;color:#7d92a4;font-size:22px}
.dots{display:flex;gap:10px}.dots i{width:14px;height:14px;border-radius:9px;background:#253949}.dots i:first-child{background:#ffb454}
.body{flex:1;display:flex;flex-direction:column;justify-content:center;padding:0 64px}
.brand{display:flex;align-items:center;gap:22px;font-size:44px;font-weight:700}
.brand svg{width:84px;height:84px}.brand span{color:#7cc4ff}
h1{margin-top:40px;font-family:"Segoe UI",system-ui,sans-serif;font-size:68px;line-height:1.1;letter-spacing:-1px;color:#ffffff}
p{margin-top:22px;font-family:"Segoe UI",system-ui,sans-serif;font-size:30px;color:#95a5b3}
.sig{margin-top:36px;display:flex;align-items:center;gap:16px;font-size:26px}
.method{padding:4px 12px;border-radius:8px;border:2px solid #2a5a86;background:#13283c;color:#7cc4ff;font-weight:700;font-size:20px;letter-spacing:2px}
.caret{display:inline-block;width:14px;height:30px;background:#ffb454;vertical-align:middle}
</style></head><body><div class="term"><div class="bar"><span class="dots"><i></i><i></i><i></i></span>chat with your AI</div>
<div class="body"><div class="brand">${ICON_SVG}<div>swim<span>sync</span></div></div>
<h1>Meet entries, built by your AI.</h1>
<p>Claude or ChatGPT builds the file you import<br>into Hy-Tek Meet Manager. Free, with no account.</p>
<div class="sig"><span class="method">MCP</span><span>swimsync.me/mcp</span><span class="caret"></span></div>
</div></div></body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'swimsync-og-'));
try {
  const page = join(dir, 'og.html');
  writeFileSync(page, html);
  const run = spawnSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${join(dir, 'profile')}`, `--screenshot=${out}`, '--window-size=1200,630', pathToFileURL(page).href], { stdio: 'inherit' });
  if (run.status !== 0) throw new Error(`The browser exited with ${run.status}`);
  console.log(`Wrote ${out}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
