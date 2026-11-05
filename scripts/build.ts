/**
 * Bundle the tool into one file, and pack the zip a coach can attach to a chat.
 *
 *   npm run build     dist/swimsync.mjs and dist/swimsync-kit.zip
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { writeZip } from '../src/hy3/zip.ts';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });
const out = join(dist, 'swimsync.mjs');

await build({
  entryPoints: [join(root, 'src', 'cli.ts')],
  outfile: out,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  minify: true,
  banner: { js: '#!/usr/bin/env node' },
});

const HOW_TO = `SwimSync: an AI builds your Meet Manager entries file.

Attach this zip to a new chat in Claude or ChatGPT, along with your roster, your
lineup or a past meet file (a photo, a PDF or a zip all work), and send:

  Unzip this. Run node swimsync.mjs guide and follow it. Here's what I need for my meet:

Then say what you need. You'll get the zip to import and a readback .txt. Check
the .txt against your notes before you use the file: it's read from the zip
itself, so it shows exactly what's in it.
`;
writeFileSync(
  join(dist, 'swimsync-kit.zip'),
  writeZip([{ name: 'swimsync.mjs', data: readFileSync(out) }, { name: 'HOW TO USE.txt', data: Buffer.from(HOW_TO) }], new Date()),
);
console.log(`${out}: ${readFileSync(out).length} bytes`);
