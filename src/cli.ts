/** The command an AI runs in its code sandbox. Run with no arguments, it prints the guide. */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import * as api from './api.ts';
import { guide } from './guide.ts';

/** The command was typed wrong, as opposed to the command being fine and its input having a problem. */
class UsageProblem extends Error {}

function load(path: string): api.InFile {
  try {
    return { name: basename(path), bytes: readFileSync(path) };
  } catch (e) {
    const { code, message } = e as NodeJS.ErrnoException;
    if (code === 'ENOENT') throw new Error(`Can't find "${path}" in this folder: ${process.cwd()}. Check the name, and that the file was attached.`);
    if (code === 'EISDIR') throw new Error(`"${path}" is a folder, not a file.`);
    throw new Error(`Can't open "${path}": ${message}`);
  }
}

function save(file: api.OutFile) {
  try {
    writeFileSync(file.name, file.data);
  } catch (e) {
    throw new Error(`Can't write "${file.name}" in ${process.cwd()}: ${(e as Error).message}. Run this from a folder you can write to.`);
  }
}

function build(path: string) {
  const file = load(path);
  const { warnings, problems, zip, txt, readback } = api.build(file.bytes, file.name, new Date());
  for (const w of warnings) console.log(`WARNING: ${w}`);
  if (!zip || !txt) {
    for (const e of problems) console.log(`PROBLEM: ${e}`);
    console.log(`No file written. ${problems.length} problem${problems.length === 1 ? '' : 's'} to fix.`);
    process.exitCode = 1;
    return;
  }
  save(zip);
  save(txt);
  console.log(`Wrote "${zip.name}"\nWrote "${txt.name}"\n\nGive the coach both files: the zip to import, and the .txt to check against their notes. The .txt is read from the zip itself, so it's the only sure record of what's in it. You can write the lineup out in your reply too, but tell them the .txt is the real readback.\n\nREADBACK\n${readback}`);
}

function main(argv: string[]) {
  const teamAt = argv.indexOf('--team');
  const code = teamAt >= 0 ? argv[teamAt + 1] : undefined;
  const args = teamAt >= 0 ? argv.filter((_, i) => i !== teamAt && i !== teamAt + 1) : argv;
  const [cmd, ...rest] = args;

  if (!cmd || cmd === 'guide' || cmd === 'help' || cmd === '--help' || cmd === '-h') return console.log(guide('command'));
  const option = args.find((a) => a.startsWith('-'));
  if (option) throw new UsageProblem(`Don't know the option "${option}". The only option is --team CODE, with read or roster.`);
  if (teamAt >= 0 && (!code || code.startsWith('-'))) throw new UsageProblem('--team needs a team code, like --team OVFT.');
  if (teamAt >= 0 && cmd !== 'read' && cmd !== 'roster') throw new UsageProblem('--team goes with read or roster.');

  if (cmd === 'read') {
    if (!rest.length) throw new UsageProblem('read needs a file: swimsync read <zip or hy3>.');
    if (rest.length > 1) throw new UsageProblem('read takes one file. To merge several past files into a roster, use swimsync roster.');
    return console.log(api.read(load(rest[0]!), code));
  }
  if (cmd === 'roster') {
    if (!rest.length) throw new UsageProblem('roster needs at least one past meet file: swimsync roster <files...>.');
    return console.log(api.roster(rest.map(load), code));
  }
  if (cmd === 'events') {
    if (!rest.length) throw new UsageProblem('events needs a program\'s words, like swimsync events high-school girls diving jv-first.');
    return console.log(api.events(rest.join(' ')));
  }
  if (cmd === 'build') {
    if (!rest.length) throw new UsageProblem('build needs a lineup file: swimsync build <lineup.txt>.');
    if (rest.length > 1) throw new UsageProblem('build takes one lineup file. A file holds one team, so build each team on its own.');
    return build(rest[0]!);
  }
  throw new UsageProblem(`Don't know the command "${cmd}". The commands are guide, read, roster, events and build. Run swimsync guide to see how they work.`);
}

try {
  main(process.argv.slice(2));
} catch (e) {
  console.log(`PROBLEM: ${(e as Error).message}`);
  process.exitCode = e instanceof UsageProblem ? 2 : 1;
}
