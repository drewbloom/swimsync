/**
 * Builds src/content.gen.ts from content/: each guide in content/guides/*.md
 * (front matter, then markdown) as HTML, and the share card content/og.png.
 * Runs before every deploy, `wrangler dev` and test run, and stops with an error
 * when a guide breaks the rules below. Warnings print but don't stop it.
 *   node scripts/content.mjs
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import { parse as parseYaml } from 'yaml';
import { events } from '../../src/api.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const GUIDES_DIR = join(ROOT, 'content', 'guides');
export const OG_FILE = join(ROOT, 'content', 'og.png');
export const OUT_FILE = join(ROOT, 'src', 'content.gen.ts');

/** Flip once ChatGPT's app directory lists SwimSync. Until then no page may say it's listed there. */
export const CHATGPT_LISTED = false;

/** The hub's sections, in the hub's order. */
export const SECTIONS = {
  setup: 'Get set up',
  ai: 'Using AI',
  rules: 'High school rules',
  files: 'Files and Meet Manager',
  entries: 'Building and changing entries',
};

/** Within a section, these slugs come first, in this order; any other guide follows by date. */
const ORDER = [
  'claude', 'chatgpt',
  'high-school-swimming-event-limits', 'high-school-swim-meet-order-of-events', 'swim-relay-entries',
  'hy3-file', 'send-entries-to-meet-host', 'meet-manager-import-entries',
  'meet-manager-entries-without-team-manager', 'edit-meet-entries-file', 'swim-meet-seed-times', 'lineup-photo-to-entries', 'club-summer-league-meet-entries',
];

/** The guides cover setting up a meet, and never claim a partnership. Word boundaries keep longer words clear. */
const BANNED = [/\bresults? export/i, /\bscoring\b/i, /\bscor(e|es|ed)\b/i, /\bendorse/i, /\bofficial partner/i];
const LISTED_CLAIMS = [/listed in ChatGPT/i, /in ChatGPT'?s (app )?directory/i, /ChatGPT app directory listing/i];

const KEYS = new Set(['title', 'seoTitle', 'description', 'date', 'updated', 'section', 'faq', 'related']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What in this text breaks the public-content rules, one line each. */
export function lint(text) {
  const rules = [...BANNED, ...(CHATGPT_LISTED ? [] : LISTED_CLAIMS)];
  return rules.flatMap((rule) => {
    const m = rule.exec(text);
    return m ? [`says "${m[0]}"`] : [];
  });
}

/** The search title: the SEO title or the H1, with " | SwimSync" unless it already names SwimSync. */
export const searchTitle = (g) => {
  const t = g.seoTitle || g.title;
  return /swimsync/i.test(t) ? t : `${t} | SwimSync`;
};

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v);

const marked = new Marked({ gfm: true });
// Tables scroll sideways on a phone, like the rest of the site's tables.
const scroll = (html) => html.replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>');
const unescape = (html) => html.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** A built-in program's numbered events as a table, from the same function the tool's events() runs. */
function eventsTable(words) {
  const rows = events(words).split('\n').map((line) => {
    const [, number, name] = /^Event (\S+) (.*)$/.exec(line);
    return `<tr><td>${esc(number)}</td><td>${esc(name)}</td></tr>`;
  });
  return `\n\n<table><thead><tr><th>Event</th><th>What it is</th></tr></thead><tbody>${rows.join('')}</tbody></table>\n\n`;
}

function placeholders(body, fail) {
  return body.replace(/\{\{(.*?)\}\}/g, (all, inside) => {
    const m = /^\s*events\s+"([^"]+)"\s*$/.exec(inside);
    if (!m) return fail(`has an unknown placeholder ${all}. The only one is {{events "<program words>"}}`), '';
    try {
      return eventsTable(m[1]);
    } catch (e) {
      return fail(`${all}: ${e.message}`), '';
    }
  });
}

/** One guide from its file's text. Problems go to `fail`; a guide with any isn't usable. */
function parseGuide(slug, source, fail) {
  if (!SLUG.test(slug)) fail(`the file name must be lowercase words joined by hyphens, like hy3-file.md`);
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  if (!m) return fail('must start with front matter between --- lines'), null;
  let front;
  try {
    front = parseYaml(m[1]) ?? {};
  } catch (e) {
    return fail(`front matter isn't valid YAML: ${e.message}`), null;
  }
  for (const key of Object.keys(front)) if (!KEYS.has(key)) fail(`has an unknown front matter key "${key}". The keys are ${[...KEYS].join(', ')}`);
  for (const problem of lint(source)) fail(problem);

  const text = (key, optional = false) => {
    const v = front[key];
    if (v === undefined && optional) return undefined;
    if (typeof v !== 'string' || !v.trim()) return fail(`needs ${key}`), '';
    return v.trim();
  };
  const title = text('title');
  const seoTitle = text('seoTitle', true);
  const description = text('description');
  const date = day(front.date);
  const updated = front.updated === undefined ? date : day(front.updated);
  const section = text('section');
  if (!(section in SECTIONS)) fail(`section must be one of ${Object.keys(SECTIONS).join(', ')}`);
  if (typeof date !== 'string' || !DAY.test(date)) fail('date must be YYYY-MM-DD');
  if (typeof updated !== 'string' || !DAY.test(updated)) fail('updated must be YYYY-MM-DD');
  else if (updated < date) fail('updated is before date');
  if (description.length < 70 || description.length > 160) fail(`description is ${description.length} characters; keep it 120-160`);
  const shown = searchTitle({ title, seoTitle });
  if (shown.length > 60) fail(`its search title "${shown}" is ${shown.length} characters; add a seoTitle of 60 or fewer (with " | SwimSync")`);

  const faq = (front.faq ?? []).map((item, i) => {
    if (!item || typeof item.q !== 'string' || typeof item.a !== 'string') return fail(`faq item ${i + 1} needs q and a`), null;
    const a = marked.parseInline(item.a.trim());
    return { q: item.q.trim(), a, text: unescape(a) };
  }).filter(Boolean);
  if (front.faq !== undefined && !Array.isArray(front.faq)) fail('faq must be a list of q and a');
  const related = front.related ?? [];
  if (!Array.isArray(related) || related.some((r) => typeof r !== 'string')) fail('related must be a list of guide slugs');

  const html = scroll(marked.parse(placeholders(m[2], fail)));
  if (/<h1[\s>]/i.test(html)) fail('the body has a level-1 heading; the title is the only one. Use ## for sections');
  return { slug, title, ...(seoTitle ? { seoTitle } : {}), description, date, updated, section, faq, related: Array.isArray(related) ? related : [], html };
}

/** Every guide in `dir`, in hub order, with any errors and warnings. */
export function build(dir = GUIDES_DIR) {
  const errors = [];
  const warnings = [];
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').sort() : [];
  const guides = files.map((file) => {
    const slug = file.slice(0, -3);
    return parseGuide(slug, readFileSync(join(dir, file), 'utf8'), (problem) => errors.push(`${file}: ${problem}`));
  }).filter(Boolean);
  const slugs = new Set(guides.map((g) => g.slug));
  for (const g of guides) {
    for (const r of g.related) if (r === g.slug || !slugs.has(r)) warnings.push(`${g.slug}.md: related guide "${r}" ${r === g.slug ? 'is itself' : "doesn't exist yet"}; it's left out`);
    g.related = g.related.filter((r) => r !== g.slug && slugs.has(r));
  }
  const sections = Object.keys(SECTIONS);
  const rank = (slug) => (ORDER.includes(slug) ? ORDER.indexOf(slug) : ORDER.length);
  guides.sort((a, b) => sections.indexOf(a.section) - sections.indexOf(b.section) || rank(a.slug) - rank(b.slug) || a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug));
  return { guides, errors, warnings };
}

/** The TypeScript module the Worker imports. */
export function toModule(guides, ogPng) {
  return `// Made by scripts/content.mjs from content/. Don't edit: change content/ and run node scripts/content.mjs.
export type Section = ${Object.keys(SECTIONS).map((s) => `'${s}'`).join(' | ')};
export interface Guide {
  slug: string;
  title: string;
  seoTitle?: string;
  description: string;
  date: string;
  updated: string;
  section: Section;
  faq: { q: string; a: string; text: string }[];
  related: string[];
  html: string;
}
export const SECTIONS: Record<Section, string> = ${JSON.stringify(SECTIONS)};
export const GUIDES: Guide[] = ${JSON.stringify(guides, null, 1)};
/** The 1200x630 share card, content/og.png. */
export const OG_PNG = '${ogPng.toString('base64')}';
`;
}

/** The module as it should be now, from content/. Throws if any guide has an error. */
export function generate(dir = GUIDES_DIR) {
  const { guides, errors, warnings } = build(dir);
  if (errors.length) throw new Error(`The guides have problems:\n  ${errors.join('\n  ')}`);
  return { module: toModule(guides, readFileSync(OG_FILE)), warnings, count: guides.length };
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  try {
    const { module, warnings, count } = generate();
    for (const w of warnings) console.warn(`warning: ${w}`);
    const old = existsSync(OUT_FILE) ? readFileSync(OUT_FILE, 'utf8') : '';
    if (old !== module) writeFileSync(OUT_FILE, module);
    console.log(`content: ${count} guide${count === 1 ? '' : 's'}, ${(module.length / 1024).toFixed(1)} KB${old === module ? ', unchanged' : ''}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
