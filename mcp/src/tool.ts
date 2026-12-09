/**
 * The swimsync tool: its description, and the functions the code it runs can
 * call. They're the command's own (src/api.ts), with files passed as links or
 * text instead of paths, and a download link instead of files on disk.
 */
import * as api from '../../src/api.ts';
import { guide, type Surface } from '../../src/guide.ts';
import type { UnzipBudget } from '../../src/hy3/zip.ts';
import type { Functions } from './sandbox.ts';
import { HOURS, newToken, type Stored } from './store.ts';

// Claude reads about the first 2,000 characters of a tool description (tested), so the guide carries the rest.
export const DESCRIPTION = `SwimSync builds the entries file a swim coach imports into Hy-Tek Meet Manager, from a roster, a lineup or a past meet file. Send \`code\`: JavaScript that returns what you want back. Start with return swimsync.guide() and follow it.
swimsync.guide() → how to write a lineup and work with the coach
swimsync.read(file, team?) → an existing meet file as a lineup, to change it or reuse its roster
swimsync.roster([files], team?) → past meet files merged into one roster, with best times
swimsync.events(program) → a built-in program's numbered events, e.g. swimsync.events('high-school girls diving jv-first')
swimsync.build(lineup) → checks the lineup; if it passes, a download link for the zip and the readback
swimsync.upload() → a link where the coach uploads a meet file (.zip or .hy3) for you to read
A file is a link from upload or build, or a .hy3 file's text. Functions return text.
Example: return swimsync.build(\`MEET: Hallucination vs Overfit
DATE: 2026-10-13
...\`)`;

export const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', description: 'JavaScript to run. Return what you want back, e.g. return swimsync.guide()' },
  },
  required: ['code'],
  additionalProperties: false,
};

/** What a link names: a build's files, or an upload. */
export const LINK = /\/([fu])\/([A-Za-z0-9_-]{24})(?![A-Za-z0-9_-])/g;

export interface Session {
  /** Where links point, like https://swimsync.me */
  origin: string;
  now: Date;
  /** What the links in the code hold, fetched before it runs, by "f/token" or "u/token". */
  found: Map<string, Stored>;
  /** Builds to store once the code has run, by token. */
  toSave: Map<string, Stored>;
}

const BASE64 = /^[A-Za-z0-9+/=\s_-]+$/;

/** The files a link, a .hy3's text or a base64 zip stands for. */
function filesFrom(file: unknown, s: Session): api.InFile[] {
  if (typeof file !== 'string' || !file.trim()) throw new Error('A file is a link from upload or build, or a .hy3 file\'s text.');
  const text = file.trim();
  const link = [...text.matchAll(LINK)][0];
  if (link && text.length < 200) {
    const [, kind, token] = link;
    const stored = s.found.get(`${kind}/${token}`) ?? (kind === 'f' ? s.toSave.get(token!) : undefined);
    if (stored) return stored.files.filter((f) => !/\.txt$/i.test(f.name)).map((f) => ({ name: f.name, bytes: f.data }));
    if (kind === 'u') throw new Error(`Nothing has been uploaded at ${text} yet, or it was more than ${HOURS} hours ago. Ask the coach to open the link and upload the file, then try again.`);
    throw new Error(`${text} has expired: files are kept for ${HOURS} hours. Build the lineup again for a new link.`);
  }
  if (text.startsWith('A1')) return [{ name: 'The file', bytes: Buffer.from(text, 'latin1') }];
  if (BASE64.test(text) && text.length > 100) {
    const bytes = Buffer.from(text, 'base64');
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) return [{ name: 'The zip', bytes }];
  }
  throw new Error('That isn\'t a file this can read. A file is a link from upload or build (pass it exactly as you got it), or a .hy3 file\'s text.');
}

// Far past any real meet file, and well inside the Worker's memory: a small zip can unpack to far more.
const UNZIP_BYTES_PER_RUN = 8 * 1024 * 1024;
const MAX_ROSTER_FILES = 10;

const teamOf = (team: unknown) => {
  const code = team && typeof team === 'object' ? (team as { team?: unknown }).team : team;
  return code === undefined || code === null || code === '' ? undefined : String(code);
};

/** The functions the code (or, at /chatgpt, each tool) calls. `surface` picks the guide's wording. */
export function functions(s: Session, surface: Exclude<Surface, 'command'> = 'tool'): Functions {
  // Shared by every read and roster in the run.
  const unzip: UnzipBudget = { left: UNZIP_BYTES_PER_RUN };
  return {
    guide: () => guide(surface),
    events: (program) => {
      if (typeof program !== 'string' || !program.trim()) throw new Error("events needs a program's words, like swimsync.events('high-school girls diving jv-first').");
      return api.events(program);
    },
    read: (file, team) => {
      const files = filesFrom(file, s);
      if (files.length > 1) throw new Error(`That upload holds ${files.length} files. read takes one; to merge them into one roster, use swimsync.roster.`);
      return api.read(files[0]!, teamOf(team), unzip);
    },
    roster: (files, team) => {
      const list = Array.isArray(files) ? files : [files];
      if (!list.length) throw new Error('roster needs at least one past meet file.');
      const all = list.flatMap((f) => filesFrom(f, s));
      if (all.length > MAX_ROSTER_FILES) throw new Error(`That's ${all.length} files. roster takes at most ${MAX_ROSTER_FILES} at once; use the most recent meets.`);
      return api.roster(all, teamOf(team), unzip);
    },
    build: (lineup) => {
      if (typeof lineup !== 'string') throw new Error('build takes the lineup as text, one line per item, like swimsync.build(`MEET: ...`).');
      const { warnings, problems, zip, txt, readback } = api.build(lineup, 'The lineup', s.now);
      const warned = warnings.map((w) => `WARNING: ${w}`);
      if (!zip || !txt) {
        return [...warned, ...problems.map((p) => `PROBLEM: ${p}`), `No file made. ${problems.length} problem${problems.length === 1 ? '' : 's'} to fix.`].join('\n');
      }
      const token = newToken();
      s.toSave.set(token, { files: [zip, txt], readback });
      return [
        ...warned,
        ...(warned.length ? [''] : []),
        `Built "${zip.name}". Download it here: ${s.origin}/f/${token}`,
        '',
        `Give the coach that link. The page has the zip to import, and the readback to check against their notes. The readback is read from the zip itself, so it's the only sure record of what's in it. You can write the lineup out in your reply too, but tell them the page is the real readback. The link works for ${HOURS} hours.`,
        '',
        'READBACK',
        readback,
      ].join('\n');
    },
    upload: () => {
      const link = `${s.origin}/u/${newToken()}`;
      return `${link}\n\nSend the coach this link. They open it, choose their meet file (a .zip or .hy3; several at once is fine) and upload it. When they say it's done, read it with swimsync.read("${link}"), or swimsync.roster(["${link}"]) for several files. The link works for ${HOURS} hours.`;
    },
  };
}

// The same functions as separate tools, for apps whose rules want one tool per operation (ChatGPT's do).
const text = (description: string) => ({ type: 'string', description });
const FILE = "A link from upload or build, passed exactly as you got it, or a .hy3 file's text.";
const TEAM = text("The team's code, if the file holds more than one team.");
const schema = (properties: Record<string, object>, required: string[] = []) => ({ type: 'object', properties, required, additionalProperties: false });
const reads = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
// build and upload each make something new that expires in a day; they never change or delete anything.
const makes = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

export const SEPARATE_TOOLS = [
  {
    name: 'guide',
    title: 'How to use SwimSync',
    description: "Returns how to write a lineup, where a meet's events come from, the limits each swimmer is checked against, and how to work with the coach. Call this first, before the other SwimSync tools.",
    inputSchema: schema({}),
    annotations: { title: 'How to use SwimSync', ...reads },
  },
  {
    name: 'read',
    title: 'Read a meet file',
    description: 'Reads an existing meet file (a .zip or .hy3 from Meet Manager or Team Manager) and returns it as a lineup, to change it or reuse its roster.',
    inputSchema: schema({ file: text(FILE), team: TEAM }, ['file']),
    annotations: { title: 'Read a meet file', ...reads },
  },
  {
    name: 'roster',
    title: 'Make a roster from past meets',
    description: "Merges up to 10 past meet files into one roster, with each swimmer's best times, to use as seed times.",
    inputSchema: schema({ files: { type: 'array', items: text(FILE), minItems: 1, maxItems: 10, description: 'Up to 10 meet files.' }, team: TEAM }, ['files']),
    annotations: { title: 'Make a roster from past meets', ...reads },
  },
  {
    name: 'events',
    title: "List a program's events",
    description: "Returns a built-in high school program's numbered events. The guide says which words pick a program.",
    inputSchema: schema({ program: text("The program's words, like high-school girls diving jv-first.") }, ['program']),
    annotations: { title: "List a program's events", ...reads },
  },
  {
    name: 'build',
    title: 'Build the entries file',
    description: `Checks a lineup written as the guide says. If it passes, makes the entries zip to import into Hy-Tek Meet Manager and returns a download link, which works for ${HOURS} hours, with a readback of what's in the zip. If not, returns the problems and makes no file.`,
    inputSchema: schema({ lineup: text('The lineup, one line per item, starting MEET: ...') }, ['lineup']),
    annotations: { title: 'Build the entries file', ...makes },
  },
  {
    name: 'upload',
    title: 'Get an upload link',
    description: `Returns a link where the coach uploads a meet file (.zip or .hy3) from a phone or computer, for read or roster. The link works for ${HOURS} hours.`,
    inputSchema: schema({}),
    annotations: { title: 'Get an upload link', ...makes },
  },
];

/** Each tool's arguments, in the order its function takes them. */
export const ARGUMENTS: Record<string, string[]> = { guide: [], read: ['file', 'team'], roster: ['files', 'team'], events: ['program'], build: ['lineup'], upload: [] };
