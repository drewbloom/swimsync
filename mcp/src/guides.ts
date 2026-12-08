/**
 * The guides: the hub at /guides and each guide at /guides/<slug>, written in
 * content/guides/ and built into content.gen.ts by scripts/content.mjs.
 */
import { GUIDES, SECTIONS, type Guide, type Section } from './content.gen.ts';
import { article, breadcrumbs, CLAUDE_LISTING, esc, faq, itemList, longDate } from './seo.ts';
import { guideLinks, page } from './site.ts';

/** The way to try it, at the end of every guide and the hub. */
function cta(): string {
  const chatgpt = GUIDES.some((g) => g.slug === 'chatgpt') ? '/guides/chatgpt' : '/help';
  return `<div class="find">
<h2>Try it with your next meet</h2>
<p>SwimSync is free, with no account. Add it to Claude from the connector directory, then ask your AI for your entries.</p>
<p><a class="button" href="${CLAUDE_LISTING}">Add SwimSync to Claude</a></p>
<p class="small">Or paste <code>https://swimsync.me/mcp</code> as a custom connector. Using ChatGPT? <a href="${chatgpt}">See how to add it</a>.</p>
</div>`;
}

export function guidesHub(): Response {
  const sections = (Object.keys(SECTIONS) as Section[])
    .map((key) => [SECTIONS[key], GUIDES.filter((g) => g.section === key)] as const)
    .filter(([, list]) => list.length);
  const body = sections.length
    ? sections.map(([name, list]) => `<h2>${esc(name)}</h2>\n${guideLinks(list)}`).join('\n')
    : '<p>The first guides are on their way. Until then, <a href="/help">Help</a> covers adding SwimSync and building your entries.</p>';
  return page(
    'Guides for swim meet entries | SwimSync',
    `<p class="crumbs"><a href="/">Home</a> › Guides</p>
<h1>Guides for swim meet entries</h1>
<p class="lede">Plain answers for swim coaches and meet hosts about meet setup: entries files for Hy-Tek Meet Manager, high school event rules, and building entries with SwimSync and your AI.</p>
${body}
${cta()}`,
    {
      meta: { title: 'Guides for swim meet entries | SwimSync', description: 'Guides for swim coaches and meet hosts on meet setup: entries files for Hy-Tek Meet Manager, high school event rules, and using SwimSync with your AI.', path: '/guides' },
      data: [breadcrumbs([['Home', '/'], ['Guides', '/guides']]), itemList(GUIDES)],
    },
  );
}

/** The search title: the SEO title or the H1, with " | SwimSync" unless it already names SwimSync. Matches content.mjs. */
export const searchTitle = (g: Pick<Guide, 'title' | 'seoTitle'>) => {
  const t = g.seoTitle || g.title;
  return /swimsync/i.test(t) ? t : `${t} | SwimSync`;
};

export function guidePage(slug: string): Response | null {
  const g = GUIDES.find((x) => x.slug === slug);
  if (!g) return null;
  const path = `/guides/${g.slug}`;
  const questions = g.faq.length ? faq(g.faq) : null;
  const related = g.related.map((r) => GUIDES.find((x) => x.slug === r)).filter((x): x is Guide => !!x);
  const dates = g.updated === g.date ? `<time datetime="${g.date}">${longDate(g.date)}</time>` : `Updated <time datetime="${g.updated}">${longDate(g.updated)}</time>`;
  return page(
    searchTitle(g),
    `<p class="crumbs"><a href="/">Home</a> › <a href="/guides">Guides</a> › ${esc(SECTIONS[g.section])}</p>
<h1>${esc(g.title)}</h1>
<p class="small">${dates}</p>
<article class="prose">
${g.html}
</article>
${questions ? questions.html : ''}
${related.length ? `<h2>Related guides</h2>\n${guideLinks(related)}` : ''}
<p class="small"><a href="/guides">All guides</a></p>
${cta()}`,
    {
      meta: { title: searchTitle(g), description: g.description, path, type: 'article' },
      data: [article(g), breadcrumbs([['Home', '/'], ['Guides', '/guides'], [g.title, path]]), ...(questions ? [questions.data] : [])],
    },
  );
}

