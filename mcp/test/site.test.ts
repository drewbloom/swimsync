import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import variant from '@jitl/quickjs-wasmfile-release-sync';
import { describe, expect, it, vi } from 'vitest';
import { events } from '../../src/api.ts';
import { handle, type Env } from '../src/app.ts';
import { GUIDES, type Guide } from '../src/content.gen.ts';
import { LIMITS, loadEngine } from '../src/sandbox.ts';
import { SEPARATE_TOOLS } from '../src/tool.ts';
import { CLAUDE_LISTING, ROUTES, SITE } from '../src/seo.ts';
import type { Kv } from '../src/store.ts';

interface Content {
  build(dir: string): { guides: Guide[]; errors: string[]; warnings: string[] };
  generate(): { module: string; warnings: string[]; count: number };
  lint(text: string): string[];
  OUT_FILE: string;
}

const FIXTURES = fileURLToPath(new URL('./fixtures/guides', import.meta.url));

// The site's tests run on the real guides plus two small fixture guides, so they
// cover guide pages before any real guide is written.
vi.mock('../src/content.gen.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/content.gen.ts')>();
  const { build } = (await import('../scripts/content.mjs' as string)) as Content;
  const fixtures = build(fileURLToPath(new URL('./fixtures/guides', import.meta.url)));
  if (fixtures.errors.length) throw new Error(fixtures.errors.join('\n'));
  return { ...real, GUIDES: [...real.GUIDES, ...fixtures.guides] };
});

const content = (await import('../scripts/content.mjs' as string)) as Content;
const { QuickJS } = await loadEngine(variant);
const ORIGIN = 'https://swimsync.test';
const env: Env = { FILES: { get: async () => null, put: async () => {} } as Kv };
const request = (path: string, init?: RequestInit) => handle(new Request(`${ORIGIN}${path}`, init), env, QuickJS);
const fetchPage = async (path: string) => {
  const res = await request(path);
  return { res, html: await res.text() };
};

const attr = (html: string, pattern: RegExp) => pattern.exec(html)?.[1];
const titleOf = (html: string) => attr(html, /<title>([^<]*)<\/title>/);
const descriptionOf = (html: string) => attr(html, /<meta name="description" content="([^"]*)">/);
const unescape = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const jsonLd = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!));
const hrefs = (html: string) => [...html.matchAll(/href="(\/[^"#]*)"/g)].map((m) => m[1]!);
const fixture = (slug: string) => GUIDES.find((g) => g.slug === slug)!;
const FOOTER = "SwimSync isn't made by or affiliated with Hy-Tek";

describe('every page meant to be found', () => {
  it('has one h1, its own short title and description, a canonical address and a share card', async () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const { path } of ROUTES) {
      const { res, html } = await fetchPage(path);
      expect(res.status, path).toBe(200);
      expect(res.headers.get('Content-Type')).toContain('text/html');
      expect(res.headers.get('X-Robots-Tag'), path).toBeNull();
      expect(res.headers.get('Strict-Transport-Security')).toBe('max-age=31536000');
      expect(html.match(/<h1[\s>]/g)?.length, path).toBe(1);
      const title = unescape(titleOf(html)!);
      expect(title.length, `${path}: ${title}`).toBeLessThanOrEqual(60);
      expect(titles.has(title), `${path} repeats ${title}`).toBe(false);
      titles.add(title);
      const description = unescape(descriptionOf(html)!);
      expect(description.length, `${path}: ${description}`).toBeGreaterThanOrEqual(70);
      expect(description.length, `${path}: ${description}`).toBeLessThanOrEqual(160);
      expect(descriptions.has(description), path).toBe(false);
      descriptions.add(description);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${path}">`);
      expect(html).toContain(`<meta property="og:url" content="${SITE}${path}">`);
      expect(html).toContain('<meta property="og:image" content="https://swimsync.me/og.png">');
      expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
      expect(html, path).toContain(FOOTER);
    }
  });

  it('includes the hub and every guide', () => {
    const paths = ROUTES.map((r) => r.path);
    expect(paths).toEqual(expect.arrayContaining(['/', '/help', '/docs', '/privacy', '/terms', '/guides', '/guides/example-order', '/guides/example-setup']));
    expect(paths.length).toBe(6 + GUIDES.length);
  });

  it('links only to pages that exist', async () => {
    const pages = [...ROUTES.map((r) => r.path), '/nowhere'];
    const checked = new Map<string, number>();
    for (const path of pages) {
      for (const href of hrefs((await fetchPage(path)).html)) {
        const target = href.split('?')[0]!;
        if (!checked.has(target)) checked.set(target, (await request(target)).status);
        expect(checked.get(target), `${path} links to ${href}`).toBe(200);
      }
    }
    expect(checked.has('/guides')).toBe(true);
  });
});

describe('structured data', () => {
  it('describes SwimSync, its publisher and the site on the home page', async () => {
    const blocks = jsonLd((await fetchPage('/')).html);
    const of = (type: string) => blocks.find((b) => b['@type'] === type);
    expect(of('SoftwareApplication')).toMatchObject({ name: 'SwimSync', isAccessibleForFree: true, offers: { price: '0' }, license: 'https://opensource.org/licenses/MIT' });
    expect(of('SoftwareApplication').sameAs).toEqual(expect.arrayContaining(['https://github.com/drewbloom/swimsync', CLAUDE_LISTING]));
    expect(of('SoftwareApplication').sameAs.some((u: string) => u.startsWith('https://registry.modelcontextprotocol.io'))).toBe(true);
    expect(of('SoftwareApplication').isBasedOn.codeRepository).toBe('https://github.com/drewbloom/swimsync');
    expect(of('Organization')).toMatchObject({ name: 'Mosaic Solutions LLC', url: 'https://mosaicsolutions.tech', email: 'support@swimsync.me' });
    expect(of('WebSite')).toMatchObject({ name: 'SwimSync', url: 'https://swimsync.me/' });
    expect(of('FAQPage').mainEntity).toHaveLength(4);
  });

  it('marks each guide as an article with breadcrumbs, and its FAQ matches what the page shows', async () => {
    for (const g of GUIDES) {
      const { html } = await fetchPage(`/guides/${g.slug}`);
      const blocks = jsonLd(html);
      const articleData = blocks.find((b) => b['@type'] === 'Article');
      expect(articleData).toMatchObject({ headline: g.title, datePublished: g.date, dateModified: g.updated, author: { '@type': 'Organization', name: 'SwimSync' }, publisher: { name: 'Mosaic Solutions LLC' } });
      expect(articleData.dateModified >= articleData.datePublished).toBe(true);
      const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList');
      expect(crumbs.itemListElement.map((i: { item: string }) => i.item)).toEqual([`${SITE}/`, `${SITE}/guides`, `${SITE}/guides/${g.slug}`]);
      const faqData = blocks.find((b) => b['@type'] === 'FAQPage');
      if (!g.faq.length) {
        expect(faqData).toBeUndefined();
        continue;
      }
      const shown = [...html.matchAll(/<dt>([^<]*)<\/dt>/g)].map((m) => unescape(m[1]!));
      expect(faqData.mainEntity.map((q: { name: string }) => q.name)).toEqual(shown);
      expect(shown).toEqual(g.faq.map((f) => f.q));
    }
    const example = jsonLd((await fetchPage('/guides/example-order')).html).find((b) => b['@type'] === 'FAQPage');
    expect(example.mainEntity[0].acceptedAnswer.text).toBe('In this example, yes. See the help page for more.');
  });

  it('gives help its questions and the hub its list of guides', async () => {
    const help = jsonLd((await fetchPage('/help')).html).map((b) => b['@type']);
    expect(help).toEqual(expect.arrayContaining(['FAQPage', 'BreadcrumbList']));
    const hub = jsonLd((await fetchPage('/guides')).html);
    expect(hub.find((b) => b['@type'] === 'ItemList').itemListElement).toHaveLength(GUIDES.length);
  });
});

describe('what crawlers read', () => {
  it('lists exactly the pages meant to be found in the sitemap, with their dates', async () => {
    const { res, html: xml } = await fetchPage('/sitemap.xml');
    expect(res.headers.get('Content-Type')).toContain('application/xml');
    const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)].map((m) => [m[1], m[2]]);
    expect(urls.map(([u]) => u)).toEqual(ROUTES.map((r) => `${SITE}${r.path}`));
    for (const g of GUIDES) expect(urls).toContainEqual([`${SITE}/guides/${g.slug}`, g.updated || g.date]);
    expect(urls).toContainEqual([`${SITE}/privacy`, '2026-12-08']);
    expect(xml).not.toMatch(/swimsync\.me\/(f\/|u\/|mcp<|chatgpt<)/);
  });

  it('keeps download and upload pages out of search', async () => {
    expect((await request('/u/abcdefghijklmnopqrstuvwx')).headers.get('X-Robots-Tag')).toBe('noindex');
    expect((await request('/f/abcdefghijklmnopqrstuvwx')).headers.get('X-Robots-Tag')).toBe('noindex');
  });

  it('welcomes every crawler in robots.txt, except on private links', async () => {
    const text = await (await request('/robots.txt')).text();
    expect(text).toContain('Sitemap: https://swimsync.me/sitemap.xml');
    expect(text).toContain('Disallow: /f/');
    expect(text).toContain('Disallow: /u/');
    expect(text).not.toMatch(/^Disallow: \/\s*$/m);
    for (const bot of ['GPTBot', 'ClaudeBot', 'OAI-SearchBot', 'PerplexityBot']) expect(text).toContain(`User-agent: ${bot}`);
  });

  it('links every guide from llms.txt', async () => {
    const text = await (await request('/llms.txt')).text();
    for (const g of GUIDES) expect(text).toContain(`${SITE}/guides/${g.slug}`);
    expect(text).toContain('https://swimsync.me/mcp');
    expect(text).toContain("isn't made by or affiliated with Hy-Tek");
  });

  it('serves the 1200x630 share card', async () => {
    const res = await request('/og.png');
    expect(res.headers.get('Content-Type')).toBe('image/png');
    const png = new Uint8Array(await res.arrayBuffer());
    const view = new DataView(png.buffer);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
  });
});

describe('addresses', () => {
  it('moves a page with a trailing slash to the one without', async () => {
    for (const [from, to] of [['/help/', '/help'], ['/guides/', '/guides'], ['/guides/example-order/', '/guides/example-order'], ['/terms/?a=1', '/terms?a=1']]) {
      const res = await request(from!);
      expect(res.status, from).toBe(301);
      expect(res.headers.get('Location')).toBe(to);
    }
  });

  it('shows a page with links home for an address that goes nowhere', async () => {
    for (const path of ['/nowhere', '/guides/not-a-guide', '/f/short']) {
      const { res, html } = await fetchPage(path);
      expect(res.status, path).toBe(404);
      expect(res.headers.get('Content-Type')).toContain('text/html');
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
      expect(html).toContain('<meta name="robots" content="noindex">');
      expect(html).toContain('<nav class="nav">');
    }
  });

  it('tells a browser what the connector address is for, and leaves MCP alone', async () => {
    for (const path of ['/mcp', '/chatgpt']) {
      const browser = await request(path, { headers: { Accept: 'text/html,application/xhtml+xml' } });
      expect(browser.status).toBe(405);
      expect(browser.headers.get('Allow')).toBe('POST');
      expect(browser.headers.get('X-Robots-Tag')).toBe('noindex');
      expect(await browser.text()).toContain('connector address');
      const client = await request(path, { headers: { Accept: 'text/event-stream' } });
      expect(client.status).toBe(405);
      expect(await client.text()).toBe('This MCP server takes POST requests.');
    }
    const rpc = await request('/mcp/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) });
    expect(rpc.status).toBe(200);
    expect(await rpc.json()).toEqual({ jsonrpc: '2.0', id: 1, result: {} });
  });
});

describe('the home page and help', () => {
  it('leads with the Claude directory, then the custom connector, ChatGPT by URL and the MCP Registry', async () => {
    const { html } = await fetchPage('/');
    expect(html).toContain("Find SwimSync in Claude's connector directory");
    expect(html.indexOf(CLAUDE_LISTING)).toBeLessThan(html.indexOf('Other ways to add it'));
    expect(html).toContain(`<code>${ORIGIN}/mcp</code>`);
    expect(html).toContain('me.swimsync/swimsync');
    expect(html).toContain('Guides for coaches');
    expect(html).toContain('Does SwimSync cost anything?');
  });

  it('names /chatgpt as the version submitted for ChatGPT, and never claims a listing there', async () => {
    const help = (await fetchPage('/help')).html;
    expect(help).toContain(`${ORIGIN}/chatgpt`);
    for (const path of ['/', '/help', '/guides', '/llms.txt', ...GUIDES.map((g) => `/guides/${g.slug}`)]) {
      const text = unescape(await (await request(path)).text());
      expect(content.lint(text).filter((p) => /ChatGPT/i.test(p)), path).toEqual([]);
    }
  });
});

describe('the docs page', () => {
  it('explains the one tool and lists every function, with the limits the code enforces', async () => {
    const { res, html } = await fetchPage('/docs');
    expect(res.status).toBe(200);
    expect(html).toContain('<h1>');
    expect(titleOf(html)!.length).toBeLessThanOrEqual(60);
    expect(html).toContain(`<code>${ORIGIN}/mcp</code>`);
    expect(html).toContain(`<code>${ORIGIN}/chatgpt</code>`);
    for (const tool of SEPARATE_TOOLS) expect(html, tool.name).toContain(`id="${tool.name}"`);
    const text = unescape(html);
    expect(text).toContain(`${LIMITS.ms / 1000} seconds`);
    expect(text).toContain(`${LIMITS.calls} `);
    expect(text).toContain(LIMITS.resultChars.toLocaleString('en-US'));
    expect(jsonLd(html).map((b) => b['@type'])).toContain('TechArticle');
    expect(content.lint(text).filter((p) => /ChatGPT/i.test(p))).toEqual([]);
  });

  it('has a sidebar of its sections, and shows each function and tool collapsed until opened', async () => {
    const { html } = await fetchPage('/docs');
    const toc = /<nav class="toc"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? '';
    const targets = [...toc.matchAll(/href="#([a-z0-9-]+)"/g)].map((m) => m[1]!);
    expect(targets.length).toBeGreaterThan(8);
    for (const id of targets) expect(html, id).toContain(`id="${id}"`);
    for (const tool of SEPARATE_TOOLS) {
      expect(targets, tool.name).toContain(tool.name);
      expect(html).toMatch(new RegExp(`<details id="${tool.name}">`));
      expect(html).toMatch(new RegExp(`<details id="tool-${tool.name}">`));
      for (const arg of Object.keys(tool.inputSchema.properties)) expect(html, `${tool.name} ${arg}`).toContain(`<code>${arg}</code>`);
    }
    expect(html).not.toMatch(/<details[^>]* open/);
  });

  it('is linked from every page, the help page and llms.txt', async () => {
    expect((await fetchPage('/guides')).html).toContain('<a href="/docs">Docs</a>');
    expect((await fetchPage('/help')).html).toContain('href="/docs"');
    expect(await (await request('/llms.txt')).text()).toContain(`${SITE}/docs`);
  });
});

describe('guide pages', () => {
  it('show the article, its FAQ, related guides and the way to try it', async () => {
    const { html } = await fetchPage('/guides/example-order');
    expect(html).toContain('<h1>Example order of events for a girls meet with diving</h1>');
    expect(titleOf(html)).toBe('Example order of events | SwimSync');
    expect(html).toContain('<div class="scroll"><table>');
    expect(html).toContain('<h2>Related guides</h2>');
    expect(html).toContain('href="/guides/example-setup"');
    expect(html).not.toContain('not-written-yet');
    expect(html).toContain('href="/guides"');
    expect(html).toContain(`href="${CLAUDE_LISTING}"`);
    expect(html).toContain('Updated <time datetime="2026-12-08">December 8, 2026</time>');
    expect(html).toContain('<h2>Sources</h2>');
  });

  it("number events with the tool's own program code", async () => {
    const html = (await fetchPage('/guides/example-order')).html;
    const rows = [...html.matchAll(/<tr><td>(\d+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map((m) => `Event ${m[1]} ${m[2]}`);
    expect(rows).toEqual(events('high-school girls diving jv-first').split('\n'));
    expect(rows[8]).toBe('Event 9 Girls 1 mtr Diving Junior Varsity');
  });

  it('every guide links to the hub and to the Claude directory', async () => {
    for (const g of GUIDES) {
      const { html } = await fetchPage(`/guides/${g.slug}`);
      expect(html).toContain('href="/guides"');
      expect(html).toContain(`href="${CLAUDE_LISTING}"`);
    }
  });

  it('the hub groups guides by section', async () => {
    const { html } = await fetchPage('/guides');
    expect(html.indexOf('<h2>Get set up</h2>')).toBeLessThan(html.indexOf('<h2>High school rules</h2>'));
    expect(html).toContain('href="/guides/example-setup"');
  });
});

describe('the content build', () => {
  it('stops on a guide that breaks the rules', () => {
    const dir = mkdtempSync(join(tmpdir(), 'swimsync-guides-'));
    try {
      writeFileSync(join(dir, 'Bad_Name.md'), '---\ntitle: x\n---\nbody');
      writeFileSync(join(dir, 'broken.md'), `---
title: A guide with problems
description: Too short.
date: 2026-12-08
updated: 2026-12-01
section: nowhere
colour: blue
---
# A second top heading

The team scoring page says it's listed in ChatGPT's directory.

{{events "high-school girls"}}

{{weather}}
`);
      const { errors } = content.build(dir);
      const all = errors.join('\n');
      for (const expected of ['Bad_Name.md: the file name', 'unknown front matter key "colour"', 'section must be one of', 'description is 10 characters', 'updated is before date', 'level-1 heading', 'says "scoring"', `says "listed in ChatGPT"`, 'unknown placeholder {{weather}}', 'Say diving or no-diving']) {
        expect(all).toContain(expected);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('catches banned words without tripping on longer ones', () => {
    expect(content.lint('Coaches watch the scoreboard, and the officials are fine.')).toEqual([]);
    for (const text of ['a results export', 'the score', 'scoring', 'endorsed by', 'an official partner']) {
      expect(content.lint(text), text).not.toEqual([]);
    }
  });

  it('warns, without stopping, when a related guide is missing', () => {
    const { errors, warnings } = content.build(FIXTURES);
    expect(errors).toEqual([]);
    expect(warnings.join('\n')).toContain('"not-written-yet"');
  });

  it('is up to date, and small', () => {
    const { module } = content.generate();
    // Line endings aside: git may check the file out with CRLF.
    expect(readFileSync(content.OUT_FILE, 'utf8').replace(/\r\n/g, '\n'), 'src/content.gen.ts is stale: run node mcp/scripts/content.mjs').toBe(module.replace(/\r\n/g, '\n'));
    expect(Buffer.byteLength(module)).toBeLessThan(500 * 1024);
  });
});
