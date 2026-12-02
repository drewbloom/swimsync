/**
 * The plain lineup an AI (or a coach) reads and writes, one thing per line. It's
 * the only format anyone edits: the columns, checksums and packaging stay in the
 * engine. See src/guide.ts for how it reads.
 */
import { layouts } from './hy3/layouts.ts';
import type { Course, Entry, Lineup, MeetEvent, MeetInfo, Relay, Stroke, Swimmer, TeamInfo } from './hy3/model.ts';
import { ALL_PROGRAMS, resolveProgram, type ProgramEvent } from './programs.ts';

export interface Limits {
  individual: number;
  total: number;
  exhibitionCounts: boolean;
}
/** NFHS Rule 3-2-1, which also counts an exhibition swim as one of the four. */
export const HIGH_SCHOOL: Limits = { individual: 2, total: 4, exhibitionCounts: true };
/** NCAA Rule 5, for a 15- or 16-event dual. */
const COLLEGE: Limits = { individual: 3, total: 4, exhibitionCounts: false };

/** What a RULES line sets: limits, null for none, or undefined if it can't be read. */
function readRules(text: string | undefined): Limits | null | undefined {
  const rules = (text ?? 'high-school').trim().toLowerCase();
  if (rules === 'none') return null;
  if (rules === 'high-school') return HIGH_SCHOOL;
  if (rules === 'college') return COLLEGE;
  const own = /^(\d+) individual(?:, (\d+) total)?(, exhibition free)?$/.exec(rules);
  return own ? { individual: Number(own[1]), total: own[2] ? Number(own[2]) : Infinity, exhibitionCounts: !own[3] } : undefined;
}

const STROKES: Record<string, Stroke> = { free: 'A', back: 'B', breast: 'C', fly: 'D', im: 'E', medley: 'E', diving: 'F', diving3: 'G', platform: 'H' };
const strokeName = (s: Stroke, relay: boolean): string =>
  s === 'E' ? (relay ? 'Medley' : 'IM') : ({ A: 'Free', B: 'Back', C: 'Breast', D: 'Fly', F: 'Diving', G: 'Diving3', H: 'Platform' } as Record<string, string>)[s]!;
const GENDER_WORD = { F: 'Girls', M: 'Boys', X: 'Mixed' } as const;
const genderFrom = (w: string) => (/^(girls|women|f)$/i.test(w) ? 'F' : /^(boys|men|m)$/i.test(w) ? 'M' : /^(mixed|x)$/i.test(w) ? 'X' : undefined);

export const clock = (t: number) => (t >= 60 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : t.toFixed(2));
function parseClock(s: string): number | undefined {
  const m = /^(?:(\d+):)?(\d{1,2}(?:\.\d{1,2})?)$/.exec(s.trim());
  if (!m || (m[1] && Number(m[2]) >= 60)) return undefined;
  return Number(m[1] ?? 0) * 60 + Number(m[2]);
}
/** A diver's seed is a score, in the same column a swimmer's time goes in. */
const isDiving = (e: MeetEvent) => 'FGH'.includes(e.stroke);
const parseScore = (s: string) => (/^\d{1,4}(?:\.\d{1,2})?$/.test(s.trim()) ? Number(s) : undefined);
export const seedShown = (seed: number, e: MeetEvent) => (isDiving(e) ? seed.toFixed(2) : clock(seed));
/** Not just the right shape: 2026-02-30 looks right. */
function isRealDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}
export const lastFirst = (s: Pick<Swimmer, 'lastName' | 'firstName'>) => `${s.lastName}, ${s.firstName}`;
/** "event 5 (JV 200 IM)": so nobody has to look a number up to tell a coach what it is. */
const eventLabel = (e: MeetEvent, relay: boolean) =>
  `event ${e.number} (${[e.division, e.distance || '', strokeName(e.stroke, relay), relay ? 'relay' : ''].filter(Boolean).join(' ')})`;

function eventData(e: MeetEvent): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  if (e.genderLabel && e.genderLabel !== { F: 'G', M: 'B', X: 'X' }[e.gender]) data.genderLabel = e.genderLabel;
  if (e.divisionNumber !== undefined) {
    const usual = e.division === 'VR' ? 1 : e.division === 'JV' ? 2 : undefined;
    if (e.divisionNumber !== usual) data.divisionNumber = e.divisionNumber;
  }
  if (e.ageMin) data.ageMin = e.ageMin;
  if (e.ageMax !== undefined && e.ageMax !== 109) data.ageMax = e.ageMax;
  if (e.fee) data.fee = e.fee;
  if (e.eventType) data.eventType = e.eventType;
  return data;
}
const hasKeys = (o: object) => Object.keys(o).length > 0;

/** What an AI or a phone keyboard types in place of plain punctuation. */
const plainPunctuation = (text: string) =>
  text.replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, '-').replace(/\u00a0/g, ' ');

/**
 * Text from a file someone else made goes through here on its way out: it can't
 * start a new line or a new field, so it can't forge a lineup line. Meet Manager's
 * Windows curly apostrophe reads in as U+0092.
 */
export const fromFile = (s: string) => s.replace(/[\u0091\u0092]/g, "'").replace(/[\u0000-\u001f\u007f-\u009f|]/g, ' ').replace(/ +/g, ' ').trim();
/** A name also can't hold the / between relay swimmers. */
export const nameFromFile = (s: string) => fromFile(s.replace(/\//g, ' '));

/** Who's over the limits and what they're in. */
export function overLimits(l: Pick<Lineup, 'swimmers' | 'entries' | 'relays'>, limits: Limits) {
  const counted = (x: { exhibition?: boolean }) => limits.exhibitionCounts || !x.exhibition;
  return l.swimmers.flatMap((swimmer) => {
    const individual = l.entries.filter((e) => e.swimmerId === swimmer.id && counted(e)).map((e) => eventLabel(e.event, false));
    const relays = l.relays.filter((r) => r.legs.includes(swimmer.id) && counted(r)).map((r) => eventLabel(r.event, true));
    const all = [...individual, ...relays];
    return individual.length > limits.individual || all.length > limits.total ? [{ swimmer, individual, all }] : [];
  });
}

/** The swimmer details that are plain text, by the word that sets them. */
const TEXT_DETAILS = { usas: 'usasId', mi: 'middleInitial', nick: 'nickname', cit: 'citizenship', class: 'classYear' } as const;
const DETAILS_SAY = "A swimmer's details are #id, dob=, tm=, usas=, mi=, nick=, cit=, age= and class=.";
const LINE_WORDS = 'MEET, DATE, POOL, COURSE, TEAM, STATE, PROGRAM, EVENT, RULES, ALLOW, SWIMMER, ENTRY and RELAY';
const SHAPE = { ENTRY: 'ENTRY: 5 | Last, First | 2:44.02', RELAY: 'RELAY: 1 | A | Last, First / Last, First / Last, First / Last, First | NT' } as Record<string, string>;

export interface ParsedLineup {
  lineup?: Lineup;
  errors: string[];
  warnings: string[];
  /** Whether each event number is a relay, for showing the lineup back. */
  relayEvents: Set<string>;
  /** The limits this lineup was checked against: null if the meet has none. */
  limits: Limits | null;
}

export function parseLineup(text: string): ParsedLineup {
  const errors: string[] = [];
  const warnings: string[] = [];
  const head: Record<string, string> = {};
  const events = new Map<string, ProgramEvent>();
  const swimmers: Swimmer[] = [];
  const byName = new Map<string, Swimmer>();
  const rows: { kind: string; parts: string[]; at: string }[] = [];
  let meetData: Partial<MeetInfo> = {};
  let teamData: Partial<TeamInfo> = {};
  const allowed = new Map<string, string>();
  const eventLines = new Set<string>();
  // A swimmer whose own line was refused: that line's problem says it all, so their entries don't repeat it.
  const refused = new Set<string>();

  const json = <T>(s: string, at: string, say: string): T | undefined => {
    try {
      return JSON.parse(s) as T;
    } catch {
      errors.push(`${at}: ${say}`);
      return undefined;
    }
  };
  // Refused rather than cut: a shortened name would reach the file looking fine.
  const fits = (record: string, field: string, value: string, label: string) => {
    const max = layouts[record]![field]!.len;
    if (value.length > max) errors.push(`${label} can be ${max} characters in a Meet Manager file, and "${value}" is ${value.length}. Ask the coach how to shorten it.`);
  };

  // The program first, wherever its line is, so EVENT lines can override it.
  const lines = plainPunctuation(text).split(/\r?\n/).map((raw, i) => ({ line: raw.trim(), at: `Line ${i + 1}` })).filter((l) => l.line && !l.line.startsWith('#'));
  const badCharacters = new Map<string, string[]>();
  for (const { line, at } of lines) {
    const bad = /[^\t\x20-\x7e\xa0-\xff]/.exec(line);
    if (bad) badCharacters.set(bad[0], [...(badCharacters.get(bad[0]) ?? []), at]);
  }
  for (const [bad, ats] of badCharacters) {
    const where = `${ats[0]}${ats.slice(1).map((a) => a.replace('Line ', ', ')).join('')}`;
    errors.push(bad === '\ufffd' ? `${where}: a character didn't survive being saved. Save the lineup as UTF-8.` : `${where}: the character ${JSON.stringify(bad)} can't go in a Meet Manager file. Use the closest plain letter, and tell the coach.`);
  }
  let programs = 0;
  let programFailed = false;
  for (const { line, at } of lines) {
    const p = /^PROGRAM:\s*(.*)$/.exec(line);
    if (!p) continue;
    if (++programs > 1) {
      errors.push(`${at}: this lineup has two PROGRAM lines. Keep the one that fits the meet.`);
      continue;
    }
    const program = resolveProgram(p[1]!);
    if ('problem' in program) {
      errors.push(`${at}: ${program.problem}`);
      programFailed = true;
    } else for (const e of program.events) events.set(e.event.number, e);
  }

  for (const { line, at } of lines) {
    const m = /^([A-Z]+):\s*(.*)$/.exec(line);
    if (!m) {
      errors.push(`${at}: can't read "${line}". Each line starts with a word in capitals, like ENTRY: or SWIMMER:`);
      continue;
    }
    const kind = m[1]!;
    const rest = m[2]!;
    const parts = rest.split('|').map((p) => p.trim());
    if (['MEET', 'DATE', 'POOL', 'COURSE', 'STATE', 'RULES'].includes(kind)) {
      if (head[kind] !== undefined && head[kind] !== rest) errors.push(`${at}: a second ${kind} line says "${rest}", and the first says "${head[kind]}". Keep the right one.`);
      head[kind] ??= rest;
    } else if (kind === 'PROGRAM') continue;
    else if (kind === 'ALLOW') allowed.set(rest.toLowerCase(), rest);
    else if (kind === 'TEAM') {
      if (head.CODE !== undefined && (head.CODE !== (parts[0] ?? '') || head.TEAM !== (parts[1] ?? ''))) {
        errors.push(`${at}: a second TEAM line. A file holds one team, so write one lineup for each team.`);
        continue;
      }
      head.CODE = parts[0] ?? '';
      head.TEAM = parts[1] ?? '';
    } else if (kind === 'MEETDATA') meetData = json<Partial<MeetInfo>>(rest, at, `MEETDATA has to stay exactly as read; this isn't readable: ${rest}`) ?? {};
    else if (kind === 'TEAMDATA') teamData = json<Partial<TeamInfo>>(rest, at, `TEAMDATA has to stay exactly as read; this isn't readable: ${rest}`) ?? {};
    else if (kind === 'EVENT') {
      const [number, g, division, dist, stroke, ...more] = parts;
      const s = STROKES[(stroke ?? '').toLowerCase()];
      const gender = genderFrom(g ?? '');
      const wrong = [
        ...(number ? [] : ['no event number']),
        ...(gender ? [] : [`"${g ?? ''}" isn't Girls, Boys or Mixed`]),
        ...(/^\d+$/.test(dist ?? '') ? [] : [`"${dist ?? ''}" isn't a distance`]),
        ...(s ? [] : [`"${stroke ?? ''}" isn't Free, Back, Breast, Fly, IM, Medley or Diving`]),
      ];
      if (!number || !gender || !s || wrong.length) {
        errors.push(`${at}: ${wrong.join(', ')}. An event is number | Girls, Boys or Mixed | JV, VR or blank | distance | stroke.`);
        continue;
      }
      if (eventLines.has(number)) errors.push(`${at}: event ${number} is listed twice. Keep the line that matches the host's list.`);
      eventLines.add(number);
      fits('E1', 'eventNumber', number, `${at}: an event number`);
      fits('E1', 'division', division ?? '', `${at}: an event's division`);
      const stray = more.find((p) => p && !p.startsWith('{') && p.toLowerCase() !== 'relay');
      if (stray) errors.push(`${at}: can't read "${stray}". After the stroke, an event takes only {...} and relay.`);
      const data = more.find((p) => p.startsWith('{'));
      const extra = data ? json<Partial<MeetEvent>>(data, at, `can't read ${data}. An age group is written like {"ageMin":9,"ageMax":10}.`) : undefined;
      events.set(number, {
        event: { number, gender, distance: Number(dist), stroke: s, ...(division ? { division } : {}), ...extra },
        relay: more.some((p) => p.toLowerCase() === 'relay') || (stroke ?? '').toLowerCase() === 'medley',
      });
    } else if (kind === 'SWIMMER') {
      const [name, gender, grade, ...more] = parts;
      const n = /^([^,]+),\s*(.+)$/.exec(name ?? '');
      if (!n) {
        errors.push(`${at}: a swimmer's name is written "Last, First", got "${name}"`);
        refused.add((name ?? '').toLowerCase());
        continue;
      }
      if (gender !== 'F' && gender !== 'M') {
        errors.push(`${at}: ${name}'s gender needs to be F or M, got "${gender ?? ''}"`);
        refused.add(name!.toLowerCase());
        continue;
      }
      const g = Number(grade);
      if (grade && !(g >= 1 && g <= 12)) errors.push(`${at}: ${name}'s grade should be a number up to 12 (a senior is 12), got "${grade}". With no grade, leave it blank and add age= if you know it.`);
      fits('D1', 'lastName', n[1]!.trim(), `${at}: a last name`);
      fits('D1', 'firstName', n[2]!.trim(), `${at}: a first name`);
      const key = name!.toLowerCase();
      if (byName.has(key)) {
        errors.push(`${at}: ${name} is on the roster twice`);
        continue;
      }
      const s: Swimmer = { id: 0, gender, lastName: n[1]!.trim(), firstName: n[2]!.trim(), ...(grade ? { grade: g } : {}) };
      for (const p of more) {
        const kv = /^(\w+)=(.*)$/.exec(p);
        if (/^#\d{1,5}$/.test(p)) s.id = Number(p.slice(1));
        else if (!kv) errors.push(`${at}: can't read "${p}". ${DETAILS_SAY}`);
        else if (kv[1] === 'tm' || kv[1] === 'age') {
          const digits = kv[1] === 'tm' ? 5 : 3;
          if (!new RegExp(`^\\d{1,${digits}}$`).test(kv[2]!)) errors.push(`${at}: ${name}'s ${kv[1]}= is a number of up to ${digits} digits, got "${kv[2]}"`);
          else if (kv[1] === 'tm') s.teamId = Number(kv[2]);
          else s.age = Number(kv[2]);
        } else if (kv[1] === 'dob') {
          if (!isRealDate(kv[2]!)) errors.push(`${at}: ${name}'s dob= should look like 2010-03-04, got "${kv[2]}"`);
          s.dob = kv[2]!;
        } else if (kv[1]! in TEXT_DETAILS) {
          const field = TEXT_DETAILS[kv[1] as keyof typeof TEXT_DETAILS];
          fits('D1', field, kv[2]!, `${at}: ${name}'s ${kv[1]}=`);
          s[field] = kv[2]!;
        } else errors.push(`${at}: don't know "${kv[1]}=". ${DETAILS_SAY}`);
      }
      swimmers.push(s);
      byName.set(key, s);
    } else if (kind === 'ENTRY' || kind === 'RELAY') rows.push({ kind, parts, at });
    else errors.push(`${at}: don't know "${kind}:". The line words are ${LINE_WORDS}. For a note, start the line with #.`);
  }

  for (const [k, say] of [['MEET', 'MEET: the meet name'], ['DATE', 'DATE: YYYY-MM-DD'], ['COURSE', 'COURSE: Y, S or L'], ['CODE', 'TEAM: CODE | School']] as const) {
    if (!head[k]) errors.push(`Missing ${say}`);
  }
  if (head.DATE && !/^\d{4}-\d{2}-\d{2}$/.test(head.DATE)) errors.push(`DATE should look like 2026-10-13, got "${head.DATE}"`);
  else if (head.DATE && !isRealDate(head.DATE)) errors.push(`DATE "${head.DATE}" isn't a real date.`);
  if (head.COURSE && !/^[YSL]$/.test(head.COURSE)) errors.push(`COURSE should be Y (yards), S (short-course meters) or L (long-course meters), got "${head.COURSE}"`);
  if (head.CODE && !/^[A-Za-z0-9]{1,5}$/.test(head.CODE)) errors.push(`A team is a code of up to 5 letters, then its name, like TEAM: OVFT | Overfit Academy. The code here is "${head.CODE}"`);
  if (head.STATE && head.STATE.length > 2) errors.push(`STATE is up to 2 letters, like IA, and this says "${head.STATE}". Leave the line out if you don't know it.`);
  if (head.MEET) fits('B1', 'meetName', head.MEET, 'The meet name');
  if (head.POOL) fits('B1', 'facility', head.POOL, 'The pool name');
  if (head.TEAM) fits('C1', 'teamName', head.TEAM, 'The team name');
  if (events.size === 0 && !programFailed) errors.push('No events. Add PROGRAM: or EVENT lines.');

  const ids = new Map<number, Swimmer>();
  for (const s of swimmers) {
    if (!s.id) continue;
    const had = ids.get(s.id);
    if (had) errors.push(`#${s.id} is on both ${lastFirst(had)} and ${lastFirst(s)}. An #id belongs to one swimmer: take it off the other.`);
    ids.set(s.id, s);
  }
  const used = new Set(swimmers.map((s) => s.id).filter(Boolean));
  let nextId = 1;
  for (const s of swimmers) {
    if (s.id) continue;
    while (used.has(nextId)) nextId++;
    s.id = nextId;
    used.add(nextId);
  }

  const who = (name: string, at: string) => {
    const s = byName.get(name.toLowerCase());
    if (!s && !refused.has(name.toLowerCase())) {
      const words = name.toLowerCase().split(/[ ,]+/).filter(Boolean);
      const near = swimmers.map(lastFirst).filter((a) => words.some((w) => a.toLowerCase().split(/[ ,]+/).includes(w))).slice(0, 3);
      errors.push(`${at}: "${name}" isn't on the roster.${near.length ? ` Did you mean ${near.join(' or ')}?` : ' Add a SWIMMER line, or ask the coach.'}`);
    }
    return s;
  };

  const course = head.COURSE as Course;
  const seed = (s: string | undefined, at: string, event: MeetEvent) => {
    if (!s || /^(NT|NS)$/i.test(s)) return {};
    const m = /^(.*?)([YSL])?$/.exec(s.trim())!;
    const t = isDiving(event) ? parseScore(m[1]!) : parseClock(m[1]!);
    if (t === undefined) {
      errors.push(isDiving(event) ? `${at}: a diver's seed is a score, like 245.50, or NT. Can't read "${s}".` : `${at}: can't read the time "${s}". Write 2:44.02, 58.31 or NT.`);
      return {};
    }
    return t ? { seedTime: t, seedCourse: (m[2] as Course | undefined) ?? course } : {};
  };
  const extras = (parts: string[], at: string) => {
    const out: Pick<Entry, 'heat' | 'lane' | 'exhibition' | 'convertedSeed'> & { div?: number } = {};
    for (const p of parts) {
      const hl = /^H(\d+)\s+L(\d+)$/i.exec(p);
      const div = /^div=(\d+)$/.exec(p);
      const conv = /^conv=(.*?)([YSL])?$/.exec(p);
      if (hl) {
        out.heat = Number(hl[1]);
        out.lane = Number(hl[2]);
      } else if (div) out.div = Number(div[1]);
      else if (/^X$/i.test(p)) out.exhibition = true;
      else if (conv) {
        const t = parseClock(conv[1]!);
        if (t === undefined) errors.push(`${at}: can't read "${p}"`);
        else out.convertedSeed = { time: t, ...(conv[2] ? { course: conv[2] as Course } : {}) };
      } else if (p) errors.push(`${at}: can't read "${p}". After the time, write H1 L2 and/or X.`);
    }
    return out;
  };

  const entries: Entry[] = [];
  const relays: Relay[] = [];
  const spots = new Map<string, string>();
  const takeSpot = (ev: string, x: { heat?: number; lane?: number }, label: string, at: string) => {
    if (!x.heat) return;
    const k = `${ev}/${x.heat}/${x.lane}`;
    if (spots.has(k)) errors.push(`${at}: event ${ev} heat ${x.heat} lane ${x.lane} already has ${spots.get(k)}`);
    spots.set(k, label);
  };
  const checkGender = (s: Swimmer, e: MeetEvent, at: string) => {
    if (e.gender !== 'X' && s.gender !== e.gender) errors.push(`${at}: ${lastFirst(s)} is ${GENDER_WORD[s.gender]}, event ${e.number} is ${GENDER_WORD[e.gender]}`);
  };

  for (const r of rows) {
    const ev = events.get(r.parts[0] ?? '');
    if (!ev) {
      // With no events at all, the line saying so covers this one too.
      if (!events.size) continue;
      const numbers = [...events.keys()].sort((a, b) => parseInt(a) - parseInt(b));
      errors.push(/^\d/.test(r.parts[0] ?? '')
        ? `${r.at}: event "${r.parts[0]}" isn't in this meet, whose events run ${numbers[0]} to ${numbers[numbers.length - 1]}. Check the number, or add an EVENT line if the host's list has it.`
        : `${r.at}: ${r.kind} lines start with the event number, like ${SHAPE[r.kind]}. This one starts with "${r.parts[0]}".`);
      continue;
    }
    const label = eventLabel(ev.event, ev.relay);
    if (r.kind === 'ENTRY') {
      const [, name, time, ...rest] = r.parts;
      if (ev.relay) {
        errors.push(`${r.at}: ${label} is a relay. Use a RELAY line.`);
        continue;
      }
      if (!name) {
        errors.push(`${r.at}: an ENTRY is event | swimmer | seed time, like ${SHAPE.ENTRY}.`);
        continue;
      }
      const s = who(name, r.at);
      const t = seed(time, r.at, ev.event);
      const { div, ...x } = extras(rest, r.at);
      if (!s) continue;
      checkGender(s, ev.event, r.at);
      if (entries.some((e) => e.swimmerId === s.id && e.event.number === ev.event.number)) errors.push(`${r.at}: ${lastFirst(s)} is in ${label} twice`);
      takeSpot(ev.event.number, x, lastFirst(s), r.at);
      entries.push({ swimmerId: s.id, event: div === undefined ? ev.event : { ...ev.event, divisionNumber: div }, ...t, ...x });
    } else {
      const [, letter, legs, time, ...rest] = r.parts;
      if (!ev.relay) {
        errors.push(`${r.at}: ${label} isn't a relay. Use ENTRY lines.`);
        continue;
      }
      if (!/^[A-Z]$/.test(letter ?? '')) errors.push(`${r.at}: a relay's letter is A, B, C...; got "${letter}"`);
      const names = (legs ?? '').split('/').map((n) => n.trim()).filter(Boolean);
      if (names.length !== 4) errors.push(`${r.at}: relay ${letter} in ${label} needs four swimmers, separated by /, and has ${names.length}`);
      // "A, B, C, D" with no slashes is one mistake, not a name missing from the roster too.
      const found = names.length === 1 && names[0]!.split(',').length > 2 ? [] : names.map((n) => who(n, r.at));
      if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) errors.push(`${r.at}: relay ${letter} in ${label} has someone swimming twice`);
      if (relays.some((x) => x.event.number === ev.event.number && x.letter === letter)) errors.push(`${r.at}: ${label} has two relay ${letter}s`);
      const t = seed(time, r.at, ev.event);
      const { div, ...x } = extras(rest, r.at);
      for (const s of found) {
        if (!s) continue;
        checkGender(s, ev.event, r.at);
      }
      takeSpot(ev.event.number, x, `relay ${letter}`, r.at);
      if (found.every(Boolean) && names.length === 4) relays.push({ letter: letter!, event: div === undefined ? ev.event : { ...ev.event, divisionNumber: div }, legs: found.map((s) => s!.id), ...t, ...x });
    }
  }

  for (const e of [...entries, ...relays]) {
    if (e.seedTime && e.seedCourse !== course && !e.convertedSeed) errors.push(`Event ${e.event.number}: ${clock(e.seedTime)}${e.seedCourse} is in another course. Add conv= with the time converted to ${course}, like conv=1:03.40${course}.`);
  }

  for (const [key, name] of allowed) if (!byName.has(key)) errors.push(`ALLOW: "${name}" isn't on the roster.`);
  const rules = readRules(head.RULES);
  if (rules === undefined) errors.push(`RULES is high-school, college, none, or a meet's own numbers like 3 individual, 4 total. Got "${head.RULES}"`);
  const limits = rules === undefined ? HIGH_SCHOOL : rules;
  const over = limits ? overLimits({ swimmers, entries, relays }, limits) : [];
  for (const [key, name] of allowed) {
    if (byName.has(key) && !over.some((o) => lastFirst(o.swimmer).toLowerCase() === key)) warnings.push(`ALLOW: ${name} does nothing, since that swimmer isn't over the limits.`);
  }
  if (limits) {
    for (const { swimmer: s, individual: i, all: a } of over) {
      if (allowed.has(lastFirst(s).toLowerCase())) {
        warnings.push(`${lastFirst(s)} is over the limits, with ${i.length} individual event${i.length === 1 ? '' : 's'} and ${a.length} in all, approved with an ALLOW line.`);
        continue;
      }
      const overI = i.length - limits.individual;
      const overA = a.length - limits.total;
      const what = overI > 0 && overA > 0 && overI >= overA
        ? `Dropping ${overI} individual event${overI === 1 ? '' : 's'} fixes both.`
        : overI > 0 && overA > 0
          ? `That takes dropping ${overA} events, at least ${overI} of them individual.`
          : overI > 0
            ? `Drop ${overI} individual event${overI === 1 ? '' : 's'}.`
            : `Drop ${overA} event${overA === 1 ? '' : 's'}.`;
      errors.push(`${lastFirst(s)} is in ${i.length} individual event${i.length === 1 ? '' : 's'} and ${a.length} in all: ${a.join(', ')}. ${limits.total === Infinity ? `The limit is ${limits.individual} individual` : `The limits are ${limits.individual} individual and ${limits.total} in all`}, ${limits.exhibitionCounts ? 'counting' : 'not counting'} exhibition swims.${head.RULES ? '' : " These are the high school limits, the default; if this meet has its own, set RULES."} ${what} Ask the coach which, or if it's intended; if it is, add the line ALLOW: ${lastFirst(s)}`);
    }
  }

  const inMeet = new Set([...entries.map((e) => e.swimmerId), ...relays.flatMap((r) => r.legs)]);
  // While entries are failing, who's "in no events" isn't known yet.
  if (!errors.length && !entries.length && !relays.length) warnings.push('This lineup has no ENTRY or RELAY lines, so the file will hold only the roster.');
  else if (!errors.length) for (const s of swimmers) if (!inMeet.has(s.id)) warnings.push(`${lastFirst(s)} is on the roster but in no events.`);
  for (const s of swimmers) {
    const onRelays = new Map<string, Relay[]>();
    for (const r of relays) if (r.legs.includes(s.id)) onRelays.set(r.event.number, [...(onRelays.get(r.event.number) ?? []), r]);
    for (const same of onRelays.values()) {
      if (same.length > 1) warnings.push(`${lastFirst(s)} is on relays ${same.map((r) => r.letter).join(' and ')} in ${eventLabel(same[0]!.event, true)}. Check it.`);
    }
  }
  for (const e of entries) {
    if (!e.seedTime || !e.event.distance) continue;
    const pace = e.seedTime / e.event.distance;
    if (pace < 0.19) warnings.push(`${clock(e.seedTime)} looks too fast for ${eventLabel(e.event, false)}. Check it.`);
    if (pace > 1.2) warnings.push(`${clock(e.seedTime)} looks too slow for ${eventLabel(e.event, false)}. Check it.`);
  }
  // Team software fills in a birth date it doesn't know with an old stand-in. A swimmer in school isn't 22.
  // In a high-school meet everyone is in school, graded or not: Team Manager often leaves the grade blank.
  if (head.DATE && isRealDate(head.DATE)) {
    const [my, mm, md] = head.DATE.split('-').map(Number) as [number, number, number];
    for (const s of swimmers) {
      if ((s.grade === undefined && limits !== HIGH_SCHOOL) || !s.dob) continue;
      const [by, bm, bd] = s.dob.split('-').map(Number) as [number, number, number];
      const age = my - by - (mm < bm || (mm === bm && md < bd) ? 1 : 0);
      if (age >= 22) warnings.push(`${lastFirst(s)}'s dob=${s.dob} makes them ${age} on the meet date, which looks like a stand-in from the coach's team software. Ask the coach for the real one; if they don't have it, leave it as it is.`);
    }
  }

  const relayEvents = new Set([...events.values()].filter((p) => p.relay).map((p) => p.event.number));
  if (errors.length) return { errors, warnings, relayEvents, limits };
  const teamName = head.TEAM || head.CODE!;
  return {
    errors,
    warnings,
    relayEvents,
    limits,
    lineup: {
      meet: { name: head.MEET!, facility: head.POOL ?? '', startDate: head.DATE!, endDate: head.DATE!, course, ...meetData },
      team: { code: head.CODE!, name: teamName, shortName: teamName.split(' ')[0]!.slice(0, layouts.C1!.shortName!.len), ...(head.STATE ? { lsc: head.STATE } : {}), ...teamData },
      swimmers,
      entries,
      relays,
    },
  };
}

/** A swim from a results file has been swum: its heat and lane are history, not part of a new lineup. */
const after = (x: Entry | Relay, event: MeetEvent) =>
  `${x.convertedSeed ? ` | conv=${clock(x.convertedSeed.time)}${x.convertedSeed.course ?? ''}` : ''}${x.heat && !x.result ? ` | H${x.heat} L${x.lane}` : ''}${x.exhibition ? ' | X' : ''}${x.event.divisionNumber !== undefined && x.event.divisionNumber !== event.divisionNumber ? ` | div=${x.event.divisionNumber}` : ''}`;

function seedText(x: Pick<Entry, 'seedTime' | 'seedCourse' | 'event'>, course: Course) {
  if (!x.seedTime) return 'NT';
  return `${seedShown(x.seedTime, x.event)}${x.seedCourse && x.seedCourse !== course ? x.seedCourse : ''}`;
}

const sameEvent = (a: MeetEvent, b: MeetEvent) => a.number === b.number && a.gender === b.gender && a.distance === b.distance && a.stroke === b.stroke && (a.division ?? '') === (b.division ?? '');

/** The one program a file's events fit, so adding an event the file didn't use still works. If several fit, the file's own events are all we know. */
function matchingProgram(events: ProgramEvent[]): string | undefined {
  const fits = Object.keys(ALL_PROGRAMS).filter((name) =>
    events.every((e) => ALL_PROGRAMS[name]!.some((p) => p.relay === e.relay && sameEvent(p.event, e.event))),
  );
  return fits.length === 1 ? fits[0] : undefined;
}

const eventLine = (p: ProgramEvent) => {
  const data = eventData(p.event);
  return [
    `EVENT: ${p.event.number}`,
    GENDER_WORD[p.event.gender],
    fromFile(p.event.division ?? ''),
    p.event.distance,
    strokeName(p.event.stroke, p.relay),
    ...(p.relay ? ['relay'] : []),
    ...(hasKeys(data) ? [fromFile(JSON.stringify(data))] : []),
  ].join(' | ');
};

const isGrade = (g: number | undefined) => g !== undefined && g >= 1 && g <= 12;

function swimmerLine(s: Swimmer) {
  const tail = [
    `#${s.id}`,
    ...(s.dob ? [`dob=${s.dob}`] : []),
    ...(s.teamId ? [`tm=${s.teamId}`] : []),
    ...(s.usasId ? [`usas=${fromFile(s.usasId)}`] : []),
    ...(s.middleInitial ? [`mi=${fromFile(s.middleInitial)}`] : []),
    ...(s.nickname ? [`nick=${fromFile(s.nickname)}`] : []),
    ...(s.citizenship ? [`cit=${fromFile(s.citizenship)}`] : []),
    ...(s.age ? [`age=${s.age}`] : []),
    ...(s.classYear && s.classYear !== String(isGrade(s.grade) ? s.grade : '') ? [`class=${fromFile(s.classYear)}`] : []),
  ];
  return [`SWIMMER: ${lastFirst(s)}`, s.gender, isGrade(s.grade) ? s.grade : '', ...tail].join(' | ');
}

/** Print a lineup (read from any file) as the text parseLineup reads back. */
export function lineupText(l: Lineup): string {
  const swimmers = l.swimmers.map((s) => ({ ...s, lastName: nameFromFile(s.lastName), firstName: nameFromFile(s.firstName) }));
  const name = new Map(swimmers.map((s) => [s.id, lastFirst(s)]));
  const course = l.meet.course;
  const evs = new Map<string, ProgramEvent>();
  for (const e of l.entries) if (!evs.has(e.event.number)) evs.set(e.event.number, { event: e.event, relay: false });
  for (const r of l.relays) if (!evs.has(r.event.number)) evs.set(r.event.number, { event: r.event, relay: true });
  const events = [...evs.values()].sort((a, b) => parseInt(a.event.number) - parseInt(b.event.number) || a.event.number.localeCompare(b.event.number));
  const program = matchingProgram(events);
  const listed = program ? events.filter((e) => hasKeys(eventData(e.event))) : events;

  const m = l.meet;
  const meetData = {
    ...(m.endDate && m.endDate !== m.startDate ? { endDate: m.endDate } : {}),
    ...(m.ageUpDate ? { ageUpDate: m.ageUpDate } : {}),
    ...(m.altitude ? { altitude: m.altitude } : {}),
    ...(m.notes ? { notes: m.notes } : {}),
    ...(m.location ? { location: m.location } : {}),
    ...(m.sanction ? { sanction: m.sanction } : {}),
    ...(m.divisions ? { divisions: m.divisions } : {}),
    ...(m.meetClass ? { meetClass: m.meetClass } : {}),
    ...(m.meetStyle ? { meetStyle: m.meetStyle } : {}),
  };
  const t = l.team;
  const teamData = {
    ...((t.shortName ?? '') !== t.name.split(' ')[0] ? { shortName: t.shortName ?? '' } : {}),
    ...(t.contact1 ? { contact1: t.contact1 } : {}),
    ...(t.contact2 ? { contact2: t.contact2 } : {}),
    ...(t.address ? { address: t.address } : {}),
    ...(t.phone ? { phone: t.phone } : {}),
  };
  const once = new Set<string>();
  const firstPerEvent = <T extends { event: MeetEvent }>(x: T, key: string) => {
    // A results file has a line per round; a lineup has one per swimmer per event.
    const k = `${x.event.number}|${key}`;
    if (once.has(k)) return false;
    once.add(k);
    return true;
  };
  const relayLines = l.relays.filter((r) => firstPerEvent(r, r.letter)).map((r) => {
    const line = `RELAY: ${r.event.number} | ${r.letter} | ${r.legs.map((id) => name.get(id)).join(' / ')} | ${seedText(r, course)}${after(r, evs.get(r.event.number)!.event)}`;
    return r.legs.length === 4 ? line : `# Not four swimmers named: ${line}`;
  });

  return [
    `MEET: ${fromFile(m.name)}`,
    `DATE: ${fromFile(m.startDate)}`,
    `POOL: ${fromFile(m.facility)}`,
    `COURSE: ${course}`,
    `TEAM: ${fromFile(t.code)} | ${fromFile(t.name)}`,
    ...(t.lsc ? [`STATE: ${fromFile(t.lsc)}`] : []),
    ...(hasKeys(meetData) ? [`MEETDATA: ${JSON.stringify(meetData)}`] : []),
    ...(hasKeys(teamData) ? [`TEAMDATA: ${JSON.stringify(teamData)}`] : []),
    ...(program ? [`PROGRAM: ${program}`] : []),
    '',
    ...(listed.length ? [...listed.map(eventLine), ''] : []),
    ...swimmers.map(swimmerLine),
    '',
    ...l.entries.filter((e) => firstPerEvent(e, String(e.swimmerId))).map((e) => `ENTRY: ${e.event.number} | ${name.get(e.swimmerId)} | ${seedText(e, course)}${after(e, evs.get(e.event.number)!.event)}`),
    '',
    ...relayLines,
    '',
  ].join('\n');
}
