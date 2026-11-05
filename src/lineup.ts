/**
 * The plain lineup an AI (or a coach) reads and writes, one thing per line. It's
 * the only format anyone edits: the columns, checksums and packaging stay in the
 * engine. See src/guide.ts for how it reads.
 */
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
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : undefined;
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
  const allowed = new Set<string>();

  const json = <T>(s: string, at: string, label: string): T | undefined => {
    try {
      return JSON.parse(s) as T;
    } catch {
      errors.push(`${at}: ${label} has to stay exactly as read; this isn't readable: ${s}`);
      return undefined;
    }
  };

  // The program first, wherever its line is, so EVENT lines can override it.
  const lines = plainPunctuation(text).split(/\r?\n/).map((raw, i) => ({ line: raw.trim(), at: `Line ${i + 1}` })).filter((l) => l.line && !l.line.startsWith('#'));
  for (const { line, at } of lines) {
    const bad = /[^\t\x20-\x7e\xa0-\xff]/.exec(line);
    if (bad) errors.push(`${at}: the character ${JSON.stringify(bad[0])} can't go in a Meet Manager file. Spell it with plain letters.`);
  }
  for (const { line, at } of lines) {
    const p = /^PROGRAM:\s*(.*)$/.exec(line);
    if (!p) continue;
    const program = resolveProgram(p[1]!);
    if ('problem' in program) errors.push(`${at}: ${program.problem}`);
    else for (const e of program.events) events.set(e.event.number, e);
  }

  for (const { line, at } of lines) {
    const m = /^([A-Z]+):\s*(.*)$/.exec(line);
    if (!m) {
      errors.push(`${at}: can't read "${line}". Each line starts with a word like ENTRY: or SWIMMER:`);
      continue;
    }
    const kind = m[1]!;
    const rest = m[2]!;
    const parts = rest.split('|').map((p) => p.trim());
    if (['MEET', 'DATE', 'POOL', 'COURSE', 'STATE', 'RULES'].includes(kind)) head[kind] = rest;
    else if (kind === 'PROGRAM') continue;
    else if (kind === 'ALLOW') allowed.add(rest.toLowerCase());
    else if (kind === 'TEAM') {
      head.CODE = parts[0] ?? '';
      head.TEAM = parts[1] ?? '';
    } else if (kind === 'MEETDATA') meetData = json<Partial<MeetInfo>>(rest, at, 'MEETDATA') ?? {};
    else if (kind === 'TEAMDATA') teamData = json<Partial<TeamInfo>>(rest, at, 'TEAMDATA') ?? {};
    else if (kind === 'EVENT') {
      const [number, g, division, dist, stroke, ...more] = parts;
      const s = STROKES[(stroke ?? '').toLowerCase()];
      const gender = genderFrom(g ?? '');
      if (!number || !s || !gender || !/^\d+$/.test(dist ?? '')) {
        errors.push(`${at}: an event is number | Girls, Boys or Mixed | JV, VR or blank | distance | Free, Back, Breast, Fly, IM, Medley or Diving`);
        continue;
      }
      const data = more.find((p) => p.startsWith('{'));
      const extra = data ? json<Partial<MeetEvent>>(data, at, 'An event\'s {...}') : undefined;
      events.set(number, {
        event: { number, gender, distance: Number(dist), stroke: s, ...(division ? { division } : {}), ...extra },
        relay: more.some((p) => p.toLowerCase() === 'relay') || (stroke ?? '').toLowerCase() === 'medley',
      });
    } else if (kind === 'SWIMMER') {
      const [name, gender, grade, ...more] = parts;
      const n = /^([^,]+),\s*(.+)$/.exec(name ?? '');
      if (!n) {
        errors.push(`${at}: a swimmer's name is written "Last, First", got "${name}"`);
        continue;
      }
      if (gender !== 'F' && gender !== 'M') {
        errors.push(`${at}: ${name}'s gender needs to be F or M`);
        continue;
      }
      const g = Number(grade);
      if (grade && !(g >= 1 && g <= 12)) errors.push(`${at}: ${name}'s grade should be a number up to 12, got "${grade}"`);
      const key = name!.toLowerCase();
      if (byName.has(key)) {
        errors.push(`${at}: ${name} is on the roster twice`);
        continue;
      }
      const s: Swimmer = { id: 0, gender, lastName: n[1]!.trim(), firstName: n[2]!.trim(), ...(grade ? { grade: g } : {}) };
      for (const p of more) {
        const kv = /^(\w+)=(.*)$/.exec(p);
        if (/^#\d+$/.test(p)) s.id = Number(p.slice(1));
        else if (!kv) errors.push(`${at}: can't read "${p}"`);
        else if (kv[1] === 'dob') s.dob = kv[2]!;
        else if (kv[1] === 'tm') s.teamId = Number(kv[2]);
        else if (kv[1] === 'usas') s.usasId = kv[2]!;
        else if (kv[1] === 'mi') s.middleInitial = kv[2]!;
        else if (kv[1] === 'nick') s.nickname = kv[2]!;
        else if (kv[1] === 'cit') s.citizenship = kv[2]!;
        else if (kv[1] === 'age') s.age = Number(kv[2]);
        else if (kv[1] === 'class') s.classYear = kv[2]!;
        else errors.push(`${at}: don't know "${kv[1]}="`);
      }
      swimmers.push(s);
      byName.set(key, s);
    } else if (kind === 'ENTRY' || kind === 'RELAY') rows.push({ kind, parts, at });
    else errors.push(`${at}: don't know "${kind}:"`);
  }

  for (const [k, say] of [['MEET', 'MEET: the meet name'], ['DATE', 'DATE: YYYY-MM-DD'], ['COURSE', 'COURSE: Y, S or L'], ['CODE', 'TEAM: CODE | School']] as const) {
    if (!head[k]) errors.push(`Missing ${say}`);
  }
  if (head.DATE && !/^\d{4}-\d{2}-\d{2}$/.test(head.DATE)) errors.push(`DATE should look like 2026-10-13, got "${head.DATE}"`);
  if (head.COURSE && !/^[YSL]$/.test(head.COURSE)) errors.push(`COURSE should be Y, S or L, got "${head.COURSE}"`);
  if (head.CODE && !/^[A-Za-z0-9]{1,5}$/.test(head.CODE)) errors.push(`The team code is up to 5 letters, got "${head.CODE}"`);
  if (events.size === 0) errors.push('No events. Add PROGRAM: or EVENT lines.');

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
    if (!s) {
      const words = name.toLowerCase().split(/[ ,]+/).filter(Boolean);
      const near = swimmers.map(lastFirst).filter((a) => words.some((w) => a.toLowerCase().split(/[ ,]+/).includes(w))).slice(0, 3);
      errors.push(`${at}: "${name}" isn't on the roster.${near.length ? ` Did you mean ${near.join(' or ')}?` : ' Add a SWIMMER line, or ask the coach.'}`);
    }
    return s;
  };

  const course = head.COURSE as Course;
  const seed = (s: string | undefined, at: string) => {
    if (!s || /^(NT|NS)$/i.test(s)) return {};
    const m = /^(.*?)([YSL])?$/.exec(s.trim())!;
    const t = parseClock(m[1]!);
    if (t === undefined) {
      errors.push(`${at}: can't read the time "${s}". Write 2:44.02, 58.31 or NT.`);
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
      errors.push(`${r.at}: event "${r.parts[0]}" isn't in this meet's program`);
      continue;
    }
    const label = eventLabel(ev.event, ev.relay);
    if (r.kind === 'ENTRY') {
      const [, name, time, ...rest] = r.parts;
      if (ev.relay) {
        errors.push(`${r.at}: ${label} is a relay. Use a RELAY line.`);
        continue;
      }
      const s = who(name ?? '', r.at);
      const t = seed(time, r.at);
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
      if (names.length !== 4) errors.push(`${r.at}: relay ${letter} in ${label} needs four swimmers, has ${names.length}`);
      const found = names.map((n) => who(n, r.at));
      if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) errors.push(`${r.at}: relay ${letter} in ${label} has someone swimming twice`);
      if (relays.some((x) => x.event.number === ev.event.number && x.letter === letter)) errors.push(`${r.at}: ${label} has two relay ${letter}s`);
      const t = seed(time, r.at);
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

  for (const name of allowed) if (!byName.has(name)) errors.push(`ALLOW: "${name}" isn't on the roster.`);
  const rules = readRules(head.RULES);
  if (rules === undefined) errors.push(`RULES is high-school, college, none, or a meet's own numbers like 3 individual, 4 total. Got "${head.RULES}"`);
  const limits = rules === undefined ? HIGH_SCHOOL : rules;
  if (limits) {
    for (const { swimmer: s, individual: i, all: a } of overLimits({ swimmers, entries, relays }, limits)) {
      if (allowed.has(lastFirst(s).toLowerCase())) {
        warnings.push(`${lastFirst(s)} is over the limits, with ${i.length} individual event${i.length === 1 ? '' : 's'} and ${a.length} in all. The coach approved it with an ALLOW line, and the readback shows it.`);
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
      errors.push(`${lastFirst(s)} is in ${i.length} individual event${i.length === 1 ? '' : 's'} and ${a.length} in all: ${a.join(', ')}. ${limits.total === Infinity ? `The limit is ${limits.individual} individual` : `The limits are ${limits.individual} individual and ${limits.total} in all`}, ${limits.exhibitionCounts ? 'counting' : 'not counting'} exhibition swims. ${what} Ask the coach which, or if it's intended; if it is, add the line ALLOW: ${lastFirst(s)}`);
    }
  }

  const inMeet = new Set([...entries.map((e) => e.swimmerId), ...relays.flatMap((r) => r.legs)]);
  for (const s of swimmers) if (!inMeet.has(s.id)) warnings.push(`${lastFirst(s)} is on the roster but in no events.`);
  for (const e of entries) {
    if (!e.seedTime || !e.event.distance) continue;
    const pace = e.seedTime / e.event.distance;
    if (pace < 0.19) warnings.push(`${clock(e.seedTime)} looks too fast for ${eventLabel(e.event, false)}. Check it with the coach.`);
    if (pace > 1.2) warnings.push(`${clock(e.seedTime)} looks too slow for ${eventLabel(e.event, false)}. Check it with the coach.`);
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
      team: { code: head.CODE!, name: teamName, shortName: teamName.split(' ')[0]!, ...(head.STATE ? { lsc: head.STATE } : {}), ...teamData },
      swimmers,
      entries,
      relays,
    },
  };
}

/** A swim from a results file has been swum: its heat and lane are history, not part of a new lineup. */
const after = (x: Entry | Relay, event: MeetEvent) =>
  `${x.convertedSeed ? ` | conv=${clock(x.convertedSeed.time)}${x.convertedSeed.course ?? ''}` : ''}${x.heat && !x.result ? ` | H${x.heat} L${x.lane}` : ''}${x.exhibition ? ' | X' : ''}${x.event.divisionNumber !== undefined && x.event.divisionNumber !== event.divisionNumber ? ` | div=${x.event.divisionNumber}` : ''}`;

function seedText(x: Pick<Entry, 'seedTime' | 'seedCourse'>, course: Course) {
  if (!x.seedTime) return 'NT';
  return `${clock(x.seedTime)}${x.seedCourse && x.seedCourse !== course ? x.seedCourse : ''}`;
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
