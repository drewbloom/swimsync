# Guides

Each guide is one markdown file here. The file name is the address: `hy3-file.md`
is served at `https://swimsync.me/guides/hy3-file`.

```
---
title: H1 text
seoTitle: optional search title (" | SwimSync" is added unless it names SwimSync)
description: 120-160 characters
date: 2026-12-08
updated: 2026-12-08
section: setup | ai | rules | files | entries
faq:
  - q: question
    a: answer (plain text, may hold markdown links)
related: [slug-a, slug-b]
---
Markdown body. Use ## for sections (the title is the only level-1 heading).
```

`{{events "high-school girls diving jv-first"}}` prints that program's numbered
events as a table, from the same code the tool's `events` runs.

After adding or changing a guide, run `node scripts/content.mjs` in `mcp/` (or
`npm test` from the repository root) and commit `src/content.gen.ts` with it.
Deploys run the same step.
