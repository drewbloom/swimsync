/**
 * What search engines and AI assistants read: each page's head tags and
 * structured data, and the sitemap, robots.txt and llms.txt, all from one list
 * of pages (ROUTES).
 */
import { GUIDES, SECTIONS, type Guide } from './content.gen.ts';

/** Every canonical address starts with this, whichever address the request came to. */
export const SITE = 'https://swimsync.me';
export const SOURCE = 'https://github.com/drewbloom/swimsync';
export const SUPPORT = 'support@swimsync.me';
export const CONNECTOR = `${SITE}/mcp`;
export const CLAUDE_LISTING = 'https://claude.ai/plugins/id/plugin_01VXoJE9wm4Kxp3fuJ5VsU3K';
export const REGISTRY_NAME = 'me.swimsync/swimsync';
export const REGISTRY_URL = `https://registry.modelcontextprotocol.io/?q=${encodeURIComponent(REGISTRY_NAME)}`;
const LICENSE = 'https://opensource.org/licenses/MIT';
const OG_IMAGE = `${SITE}/og.png`;

/** When each site page last changed, for the sitemap and the pages' own dates. Change a date when its page changes. */
export const UPDATED: Record<string, string> = {
  '/': '2026-12-08',
  '/help': '2026-12-08',
  '/docs': '2026-12-08',
  '/privacy': '2026-12-08',
  '/terms': '2026-12-05',
  '/guides': '2026-12-08',
};

export const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** 2026-12-05 → December 5, 2026 */
export const longDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const latest = (days: string[]) => days.reduce((a, b) => (b > a ? b : a));

export interface Route {
  path: string;
  lastmod: string;
}

/** Every page that's meant to be found. The sitemap lists exactly these. */
export const ROUTES: Route[] = [
  ...['/', '/help', '/docs', '/privacy', '/terms'].map((path) => ({ path, lastmod: UPDATED[path]! })),
  { path: '/guides', lastmod: latest([UPDATED['/guides']!, ...GUIDES.map((g) => g.updated)]) },
  ...GUIDES.map((g) => ({ path: `/guides/${g.slug}`, lastmod: g.updated })),
];

export interface Meta {
  title: string;
  description: string;
  path: string;
  type?: 'website' | 'article';
}

export const canonical = (path: string) => `${SITE}${path}`;

/** Description, canonical link, and the tags that make a shared link show a card. */
export function head({ title, description, path, type = 'website' }: Meta): string {
  const [t, d, url] = [esc(title), esc(description), canonical(path)];
  return `<meta name="description" content="${d}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="SwimSync"><meta property="og:url" content="${url}">
<meta property="og:title" content="${t}"><meta property="og:description" content="${d}">
<meta property="og:image" content="${OG_IMAGE}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="SwimSync: meet entries, built by your AI">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${d}"><meta name="twitter:image" content="${OG_IMAGE}">`;
}

/** A JSON-LD block. It's data, not a script, so the page's CSP doesn't apply. */
export const ld = (data: object) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>`;

const PUBLISHER = { '@type': 'Organization', '@id': `${SITE}/#publisher`, name: 'Mosaic Solutions LLC', url: 'https://mosaicsolutions.tech', email: SUPPORT };

export const organization = () => PUBLISHER;

export const website = () => ({ '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'SwimSync', url: `${SITE}/`, publisher: { '@id': PUBLISHER['@id'] } });

export const softwareApplication = (description: string) => ({
  '@type': 'SoftwareApplication',
  name: 'SwimSync',
  url: `${SITE}/`,
  description,
  applicationCategory: 'SportsApplication',
  operatingSystem: 'Web',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  license: LICENSE,
  image: `${SITE}/icon.png`,
  publisher: { '@id': PUBLISHER['@id'] },
  // codeRepository belongs to the source code, so it sits there.
  isBasedOn: { '@type': 'SoftwareSourceCode', codeRepository: SOURCE, license: LICENSE, programmingLanguage: 'TypeScript' },
  sameAs: [SOURCE, CLAUDE_LISTING, REGISTRY_URL],
});

export const breadcrumbs = (trail: [name: string, path: string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: canonical(path) })),
});

export const article = (g: Guide) => ({
  '@type': 'Article',
  headline: g.title,
  description: g.description,
  image: OG_IMAGE,
  datePublished: g.date,
  dateModified: g.updated,
  author: { '@type': 'Organization', name: 'SwimSync', url: `${SITE}/` },
  publisher: PUBLISHER,
  mainEntityOfPage: { '@type': 'WebPage', '@id': canonical(`/guides/${g.slug}`) },
  url: canonical(`/guides/${g.slug}`),
  articleSection: SECTIONS[g.section],
});

/** The docs page, as a technical article. */
export const techArticle = (headline: string, description: string, path: string) => ({
  '@type': 'TechArticle',
  headline,
  description,
  image: OG_IMAGE,
  dateModified: UPDATED[path],
  author: { '@type': 'Organization', name: 'SwimSync', url: `${SITE}/` },
  publisher: PUBLISHER,
  mainEntityOfPage: { '@type': 'WebPage', '@id': canonical(path) },
  url: canonical(path),
});

export const itemList = (guides: Guide[]) => ({
  '@type': 'ItemList',
  itemListElement: guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: canonical(`/guides/${g.slug}`) })),
});

/** A question and its answer, which may hold links (HTML). */
export interface Faq {
  q: string;
  a: string;
}

const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** The visible questions and their FAQPage data, from the same list so they can't drift apart. */
export function faq(items: Faq[], heading = 'Questions coaches ask'): { html: string; data: object } {
  const html = `<h2>${esc(heading)}</h2>
<dl class="kv faq">${items.map((i) => `<div><dt>${esc(i.q)}</dt><dd>${i.a}</dd></div>`).join('\n')}</dl>`;
  const data = {
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: text(i.a) } })),
  };
  return { html, data };
}

/** Text a crawler fetches: robots.txt, sitemap.xml, llms.txt and the share card. */
export const file = (body: BodyInit, type: string) => new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });

export function sitemap(): string {
  const urls = ROUTES.map((r) => `<url><loc>${canonical(r.path)}</loc><lastmod>${r.lastmod}</lastmod></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/** Crawlers named here get their own group, so each repeats the two private paths. */
const CRAWLERS = ['OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot'];

export function robots(): string {
  const rules = 'Allow: /\nDisallow: /f/\nDisallow: /u/';
  return `# Everyone is welcome, AI crawlers included. Download and upload links are private.
User-agent: *
${rules}

${CRAWLERS.map((c) => `User-agent: ${c}`).join('\n')}
${rules}

Sitemap: ${SITE}/sitemap.xml
`;
}

export function llmsTxt(): string {
  const bySection = Object.entries(SECTIONS).flatMap(([key, name]) => {
    const list = GUIDES.filter((g) => g.section === key);
    return list.length ? [`\n### ${name}\n`, ...list.map((g) => `- [${g.title}](${canonical(`/guides/${g.slug}`)}): ${g.description}`)] : [];
  });
  return `# SwimSync

> SwimSync lets a swim coach have Claude or ChatGPT build the entries file they import into Hy-Tek Meet Manager, from a typed lineup, a spreadsheet, a photo of a lineup sheet or a past meet file. It's free and open source (MIT), with no account and nothing to install.

The AI writes a plain lineup, one line per swimmer, entry and relay. SwimSync checks it (event limits, names against the roster, relays that are short a swimmer) and builds the entries zip, so the AI never writes the file's columns. Every file comes with a readback, read from the zip itself, for the coach to check against their notes before importing it or sending it to the meet's host.

## Works with

- Claude: find SwimSync in Claude's connector directory (${CLAUDE_LISTING}), or add a custom connector with ${CONNECTOR}
- ChatGPT: add it yourself as a custom MCP server with ${CONNECTOR} (no authentication; your plan has to allow custom servers). ${SITE}/chatgpt offers the same functions as one tool per operation; it's the version made for ChatGPT's app directory, where SwimSync is planned to be listed
- Any app that connects to remote MCP servers: ${CONNECTOR}, no sign-in
- MCP Registry: listed as ${REGISTRY_NAME} (${REGISTRY_URL})
- Offline: a kit for an AI that can run code, from ${SOURCE}/releases/latest

## What the AI can do with it

- guide: teaches the AI the lineup format, the event programs and the entry limits
- read: opens an existing meet file as a lineup, to change it or reuse its roster
- roster: merges past meet files into one roster with each swimmer's best times, for seed times
- events: lists a built-in high school program's numbered events
- build: checks the lineup and, if it passes, makes the entries zip with a readback
- upload: gives the coach a link to upload a meet file from a phone or computer

At ${CONNECTOR} these are one tool, swimsync, that runs a short JavaScript program in a sandbox with no network: the AI's code calls swimsync.build(lineup) and the rest. Full reference: ${SITE}/docs

## Which meets it covers

Event numbers should match the host's meet, so anything from the host comes first: a past file of the meet, or the host's event list. For a high school dual or invitational with nothing from the host yet, the standard high school order of events is built in, for girls, boys or both, with or without diving, and with JV first, varsity first or varsity only. College, club, Masters and summer league meets set their own events, so the coach gives the AI the host's event list. High school entry limits (4 events, 2 individual, counting diving) are checked by default, and the coach can approve going over.

## Privacy

No accounts, no logs, no tracking. Files a coach builds or uploads are kept encrypted for 24 hours so they can be downloaded, then deleted. Details: ${SITE}/privacy

## Guides

- [All guides](${SITE}/guides): meet setup guides for swim coaches and meet hosts
${bySection.join('\n')}

## Links

- [Home](${SITE}/): what SwimSync does and how to add it
- [Help](${SITE}/help): adding it to each app, example prompts, using the file, troubleshooting
- [Docs](${SITE}/docs): how the MCP server works, its sandbox limits and every function
- [Source code](${SOURCE}): everything swimsync.me runs
- Support: ${SUPPORT}

SwimSync isn't made by or affiliated with Hy-Tek. Meet Manager and Team Manager are Hy-Tek's.
`;
}
