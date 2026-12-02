import { encodeLine, type Fields } from './codec.ts';
import { fromHyGrade, hyTimestamp, toHyDate, toHyGrade, toHyTime } from './format.ts';
import { SPLITS_PER_LINE } from './layouts.ts';
import type { Entry, FileHeader, Hy3File, Lineup, MeetEvent, MeetInfo, Relay, RelayLeg, Swimmer, SwimResult, TeamInfo } from './model.ts';
import { legsFor } from './parse.ts';

export type { Lineup } from './model.ts';

/** Drop undefined so a named property that wasn't set never blanks a raw value. */
function defined(o: Record<string, string | undefined>): Fields {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Fields;
}

const str = (n: number | undefined) => (n === undefined ? undefined : String(n));

const genderAge = (g: string) => (g === 'F' ? 'G' : g === 'M' ? 'B' : g);

const divisionCode = (d: string | undefined) => (d === 'VR' ? '1' : d === 'JV' ? '2' : undefined);

/**
 * A results file writes the event number one column further left, except that
 * a letter suffix ('13F', '37A') still ends at col 42.
 */
const eventNumber = (kind: Kind, n: string) => (kind === 'results' && !/[A-Z]$/i.test(n) ? `${n} ` : n);

/** The event's columns on an E1/F1 line. A division number given with the event wins over the varsity/JV default. */
function eventFields(kind: Kind, e: MeetEvent, raw: Fields | undefined): Fields {
  // One MM 6.0 file writes the division at col 77 instead of col 92; a parsed line keeps its column.
  const atCol77 = !!raw?.divisionAlt && !raw.division && raw.divisionAlt === e.division;
  return defined({
    eventGender: e.gender,
    eventGenderAge: e.genderLabel ?? genderAge(e.gender),
    distance: String(e.distance),
    stroke: e.stroke,
    ageMin: str(e.ageMin),
    ageMax: str(e.ageMax),
    eventNumber: eventNumber(kind, e.number),
    division: atCol77 ? undefined : e.division,
    divisionAlt: atCol77 ? e.division : undefined,
    divisionCode: str(e.divisionNumber) ?? divisionCode(e.division),
    fee: e.fee === undefined ? undefined : toHyTime(e.fee),
    eventType: e.eventType,
  });
}

/** A Merge Meet Entries file, or a Results From MM to TM file. */
type Kind = 'entries' | 'results';

/** Constant columns as Meet Manager 8.0 writes them. */
const DEFAULTS = {
  /** A high-school dual: divisions by event, high-school class, two-team dual. */
  B2: { u93: '01', divisions: '02', meetClass: '03', meetStyle: '2', meetFee: '0.00' },
  C1: { u116: '0', u120: '0' },
  D1: { teamId: '0', age: '0', u103: '0', status: 'N' },
  E1: { ageMin: '0', ageMax: '109', u32: '1', fee: '0.00', convertedSeed: '0.00', points: '0.00', u69: '0.00', u79: '0', u81: 'N', u97: 'N' },
  F1: { u9: '0', ageMin: '0', ageMax: '109', u32: 'U', fee: '0.00', convertedSeed: '0.00', points: '0.00', u69: '0.00', u79: '0', u80: 'N', u81: 'N', legCount: '4', u97: 'N' },
  /** What a results file writes differently. */
  results: {
    E1: { u32: 'S', u79: '' },
    F1: { u32: 'S', u79: '' },
    E2: { u17: '0', u34: '0', button2: '0.00', button3: '0.00', backup: '0.00' },
  },
} satisfies Record<string, Fields | Record<string, Fields>>;

const HEADERS: Record<Kind, Pick<FileHeader, 'fileType' | 'description'>> = {
  entries: { fileType: '01', description: 'Merge Meet Entries' },
  results: { fileType: '07', description: 'Results From MM to TM' },
};

function headerLine(kind: Kind, h: Partial<FileHeader> | undefined, licensee: string): string {
  const now = hyTimestamp(new Date());
  return encodeLine('A1', {
    ...HEADERS[kind],
    // The vendor column Meet Manager's import reads.
    vendor: 'Hy-Tek, Ltd',
    date: now.date,
    time: now.time,
    licensee,
    ...defined({ ...h }),
  });
}

function meetLines(m: MeetInfo): string[] {
  return [
    encodeLine('B1', {
      altitude: '0',
      ...m.raw?.b1,
      ...defined({ altitude: str(m.altitude) }),
      meetName: m.name,
      facility: m.facility,
      startDate: toHyDate(m.startDate),
      endDate: toHyDate(m.endDate),
      ageUpDate: toHyDate(m.ageUpDate ?? m.startDate),
    }),
    encodeLine('B2', {
      ...DEFAULTS.B2,
      ...m.raw?.b2,
      ...defined({ notes: m.notes, location: m.location, sanction: m.sanction, divisions: m.divisions, meetClass: m.meetClass, meetStyle: m.meetStyle }),
      course: m.course,
    }),
  ];
}

function teamLine(t: TeamInfo): string {
  return encodeLine('C1', {
    ...DEFAULTS.C1,
    ...t.raw,
    ...defined({ teamCode: t.code, teamName: t.name, shortName: t.shortName, lsc: t.lsc, contact1: t.contact1, contact2: t.contact2 }),
  });
}

/** C1, then the team's address (C2) and phone (C3) lines when it has them. */
function teamLines(t: TeamInfo): string[] {
  const out = [teamLine(t)];
  if (t.address) out.push(encodeLine('C2', defined({ ...t.address })));
  if (t.phone) out.push(encodeLine('C3', defined({ ...t.phone })));
  return out;
}

/** The class as spelled ('SO'), unless the grade has since changed; a grade alone is written as a number. */
function classYear(s: Swimmer): string | undefined {
  if (s.grade === undefined) return s.classYear;
  return s.classYear !== undefined && fromHyGrade(s.classYear) === s.grade ? s.classYear : toHyGrade(s.grade);
}

function swimmerLine(s: Swimmer): string {
  return encodeLine('D1', {
    ...DEFAULTS.D1,
    ...s.raw,
    ...defined({
      gender: s.gender,
      id: String(s.id),
      lastName: s.lastName,
      firstName: s.firstName,
      nickname: s.nickname,
      middleInitial: s.middleInitial,
      usasId: s.usasId,
      citizenship: s.citizenship,
      teamId: str(s.teamId),
      dob: s.dob === undefined ? undefined : toHyDate(s.dob),
      age: str(s.age),
      classYear: classYear(s),
    }),
  });
}

/**
 * The seed as entered, and "converted" to the meet's course. SwimSync doesn't
 * convert times itself: a seed in another course needs the conversion given
 * (`convertedSeed`, as a parsed file has it). Otherwise the two are the same.
 */
function seedFields(x: Entry | Relay, course: string): Fields {
  const exhibition = x.exhibition ? 'X' : '';
  const c = x.convertedSeed;
  const converted = c && { convertedSeed: toHyTime(c.time), convertedSeedCourse: c.course ?? '' };
  if (!x.seedTime) {
    // No seed: Meet Manager repeats any seed course in the converted column too.
    const course0 = defined({ seedCourse: x.seedCourse, convertedSeedCourse: x.seedCourse });
    return { seedTime: toHyTime(0), exhibition, ...course0, ...converted };
  }
  const seedCourse = x.seedCourse ?? course;
  const time = toHyTime(x.seedTime);
  if (converted) return { seedTime: time, seedCourse, exhibition, ...converted };
  if (seedCourse !== course) {
    throw new Error(`Event ${x.event.number}: a seed in course ${seedCourse} needs converting to the meet's course ${course}`);
  }
  return { seedTime: time, seedCourse, convertedSeed: time, convertedSeedCourse: seedCourse, exhibition };
}

const resultOf = (x: Entry | Relay, what: string): SwimResult => {
  if (!x.result) throw new Error(`${what} in event ${x.event.number} has no result`);
  return x.result;
};

/** The swim's own columns on an E1/F1 line: points, in a results file. */
function scoreFields(kind: Kind, x: Entry | Relay, what: string): Fields {
  return kind === 'results' ? { points: toHyTime(resultOf(x, what).points ?? 0) } : {};
}

/** E2/F2: heat and lane in an entries file; the swim itself in a results file. */
function placementLine(kind: Kind, type: 'E2' | 'F2', x: Entry | Relay, raw: Fields | undefined, what: string): string {
  const where = defined({ heat: str(x.heat), lane: str(x.lane) });
  if (kind === 'entries') return encodeLine(type, { resultType: 'F', ...raw, ...where });
  const r = resultOf(x, what);
  const time = toHyTime(r.time);
  return encodeLine(type, {
    resultType: 'F',
    ...DEFAULTS.results.E2,
    ...raw,
    ...where,
    time,
    course: r.course ?? 'Y',
    ...defined({ resultType: r.round, timeCode: r.timeCode, dqCode: r.dq?.code }),
    exhibition: x.exhibition ? 'X' : '',
    heatPlace: String(r.heatPlace ?? r.place ?? 0),
    overallPlace: String(r.place ?? 0),
    // With no button times given, button 1 is taken to have matched the official time.
    button1: toHyTime(r.buttonTimes ? (r.buttonTimes[0] ?? 0) : r.time),
    button2: toHyTime(r.buttonTimes?.[1] ?? 0),
    button3: toHyTime(r.buttonTimes?.[2] ?? 0),
    padTime: toHyTime(r.padTime ?? r.time),
    // '0' on every finals swim and blank on every prelim swim in three files; meaning unknown.
    u123: r.round === 'P' ? '' : '0',
    ...defined({ date: r.date && toHyDate(r.date), altTimeCode: r.altTimeCode }),
    ...reactionFields(type, r.reactions),
  });
}

function reactionFields(type: 'E2' | 'F2', reactions: string[] | undefined): Fields {
  if (!reactions) return {};
  if (type === 'E2') return { reaction: reactions[0] ?? '' };
  return Object.fromEntries([1, 2, 3, 4].map((n) => [`reaction${n}`, reactions[n - 1] ?? '']));
}

/** H1 and H2: why a swim was disqualified, after its E2/F2. */
function dqLines(r: SwimResult | undefined): string[] {
  const out: string[] = [];
  if (r?.dq?.reason !== undefined) out.push(encodeLine('H1', { dqCode: r.dq.code ?? '', reason: r.dq.reason }));
  if (r?.dq?.detail !== undefined) out.push(encodeLine('H2', { dqCode: r.dq.code ?? '', detail: r.dq.detail }));
  return out;
}

function splitLines(x: Entry | Relay, round: string): string[] {
  const splits = x.result?.splits ?? [];
  const out: string[] = [];
  for (let i = 0; i < splits.length; i += SPLITS_PER_LINE) {
    const g1: Fields = {};
    splits.slice(i, i + SPLITS_PER_LINE).forEach((s, j) => {
      g1[`split${j + 1}Round`] = round;
      g1[`split${j + 1}Number`] = String(s.number);
      g1[`split${j + 1}Time`] = toHyTime(s.time);
    });
    out.push(encodeLine('G1', g1));
  }
  return out;
}

const abbrev = (lastName: string) => lastName.slice(0, 5);

function entryLines(kind: Kind, e: Entry, s: Swimmer, course: string): string[] {
  const what = `${s.firstName} ${s.lastName}'s swim`;
  const seeded = e.heat !== undefined || e.lane !== undefined;
  const out = [
    encodeLine('E1', {
      ...DEFAULTS.E1,
      ...(kind === 'results' ? DEFAULTS.results.E1 : {}),
      ...e.raw?.e1,
      gender: s.gender,
      id: String(s.id),
      abbrev: abbrev(s.lastName),
      ...eventFields(kind, e.event, e.raw?.e1),
      ...seedFields(e, course),
      ...scoreFields(kind, e, what),
      unseeded: seeded || kind === 'results' ? 'N' : 'Y',
    }),
  ];
  if (kind === 'results' || e.raw?.e2 || seeded) out.push(placementLine(kind, 'E2', e, e.raw?.e2, what));
  // No real file shows an individual swim's H1 yet; relays put it last, so this does too.
  if (kind === 'results') out.push(...splitLines(e, e.result?.round || 'F'), ...dqLines(e.result));
  return out;
}

function relayLines(kind: Kind, r: Relay, team: TeamInfo, byId: Map<number, Swimmer>, course: string): string[] {
  const what = `${team.code} relay ${r.letter}`;
  const legs = r.legs.map((id) => byId.get(id)!);
  // A parsed relay whose legs haven't changed keeps every slot as the file had
  // them: prelim and finals lineups, alternates. Otherwise the legs become a
  // fresh finals lineup.
  const slots: RelayLeg[] = asParsed(r) ? r.legSlots! : r.legs.map((swimmerId, i) => ({ swimmerId, round: 'F', order: i + 1 }));
  const f3: Fields = {};
  for (let n = 1; n <= 8; n++) {
    const slot = slots[n - 1];
    const s = slot && byId.get(slot.swimmerId);
    f3[`leg${n}Gender`] = s?.gender ?? (slot ? r.raw?.f3?.[`leg${n}Gender`] ?? '' : '');
    f3[`leg${n}Id`] = slot ? String(slot.swimmerId) : '';
    f3[`leg${n}Abbrev`] = s ? abbrev(s.lastName) : (slot ? r.raw?.f3?.[`leg${n}Abbrev`] ?? '' : '');
    f3[`leg${n}Round`] = slot?.round ?? '';
    f3[`leg${n}Order`] = slot ? String(slot.order) : '';
  }
  const f1 = encodeLine('F1', {
    ...DEFAULTS.F1,
    ...(kind === 'results' ? DEFAULTS.results.F1 : {}),
    relayLetter2: r.letter,
    ...r.raw?.f1,
    teamCode: team.code,
    relayLetter: r.letter,
    relayGender: r.event.gender,
    ...eventFields(kind, r.event, r.raw?.f1),
    ...seedFields(r, course),
    ...scoreFields(kind, r, what),
  });
  // A parsed relay that had no F3 line (no legs named) gets none.
  const legLine = slots.length || !r.legSlots ? [encodeLine('F3', f3)] : [];
  if (kind === 'results') return [f1, placementLine(kind, 'F2', r, r.raw?.f2, what), ...splitLines(r, r.result?.round || 'F'), ...legLine, ...dqLines(r.result)];
  // Meet Manager writes a relay with no heat or lane as just F1 and F3. With
  // one, it adds the F2 and re-declares the team and its four swimmers.
  const seeded = r.heat !== undefined || r.lane !== undefined || !!r.raw?.f2;
  if (!seeded) return [f1, encodeLine('F3', f3)];
  return [teamLine(team), f1, placementLine(kind, 'F2', r, r.raw?.f2, what), ...legs.flatMap((s) => [teamLine(team), swimmerLine(s)]), encodeLine('F3', f3)];
}

/** The order Meet Manager lists swimmers in: last name, then first name, ignoring case. */
export const rosterOrder = (a: Pick<Swimmer, 'lastName' | 'firstName' | 'id'>, b: Pick<Swimmer, 'lastName' | 'firstName' | 'id'>) => {
  const k = (s: Pick<Swimmer, 'lastName' | 'firstName'>) => [s.lastName.toLowerCase(), s.firstName.toLowerCase()] as const;
  const [al, af] = k(a);
  const [bl, bf] = k(b);
  return al < bl ? -1 : al > bl ? 1 : af < bf ? -1 : af > bf ? 1 : a.id - b.id;
};

const eventOrder = (a: MeetEvent, b: MeetEvent) => parseInt(a.number, 10) - parseInt(b.number, 10);

const byEvent = (a: Relay, b: Relay) => eventOrder(a.event, b.event) || (a.letter < b.letter ? -1 : a.letter > b.letter ? 1 : 0);

/** A results file lists a team's varsity relays first, then JV, each by event and letter. */
const divisionRank = (r: Relay) => (r.event.division === 'JV' ? 1 : 0);
const byDivisionThenEvent = (a: Relay, b: Relay) => divisionRank(a) - divisionRank(b) || byEvent(a, b);

function toLineup(input: Lineup | Hy3File): Lineup {
  if (!('teams' in input)) return input;
  if (input.teams.length !== 1) {
    throw new Error(`An entries file holds one team; this file has ${input.teams.length}`);
  }
  const { swimmers, entries, relays, ...team } = input.teams[0]!;
  return { header: input.header, meet: input.meet, team, swimmers, entries, relays };
}

const sameLegs = (a: number[], b: number[]) => a.length === b.length && a.every((id, i) => id === b[i]);

/** A relay read from a file whose legs are still the ones the file named. */
const asParsed = (r: Relay) => !!r.legSlots && sameLegs(r.legs, legsFor(r.legSlots, r.result?.round));

function validate(l: Pick<Lineup, 'swimmers' | 'entries' | 'relays'>): Map<number, Swimmer> {
  const byId = new Map<number, Swimmer>();
  for (const s of l.swimmers) {
    if (byId.has(s.id)) throw new Error(`Two swimmers share roster id ${s.id}`);
    byId.set(s.id, s);
  }
  for (const e of l.entries) {
    if (!byId.has(e.swimmerId)) throw new Error(`Entry in event ${e.event.number} is for swimmer ${e.swimmerId}, who is not on the roster`);
  }
  for (const r of l.relays) {
    // A relay read from a real file (a partial prelim lineup, no legs named) is written as Meet Manager wrote it.
    if (r.legs.length !== 4 && !asParsed(r)) throw new Error(`Relay ${r.letter} in event ${r.event.number} needs four swimmers, has ${r.legs.length}`);
    for (const id of r.legs) {
      if (!byId.has(id)) throw new Error(`Relay ${r.letter} in event ${r.event.number} uses swimmer ${id}, who is not on the roster`);
    }
  }
  return byId;
}

/**
 * Write a Meet Manager "Merge Meet Entries" HY3 file for one team, in the
 * order Meet Manager itself writes one: swimmers alphabetically, each with
 * their individual entries in the order given; then relays by event and letter.
 * A relay with a heat or lane re-declares its team and its four swimmers before
 * the F3 leg line; one without is just its F1 and F3.
 */
export function writeEntriesFile(input: Lineup | Hy3File): string {
  const l = toLineup(input);
  const byId = validate(l);
  const course = l.meet.course;
  const out: string[] = [headerLine('entries', l.header, l.team.name), ...meetLines(l.meet), teamLine(l.team)];
  for (const s of [...l.swimmers].sort(rosterOrder)) {
    out.push(swimmerLine(s));
    for (const e of l.entries.filter((e) => e.swimmerId === s.id)) out.push(...entryLines('entries', e, s, course));
  }
  for (const r of [...l.relays].sort(byEvent)) out.push(...relayLines('entries', r, l.team, byId, course));
  return out.map((line) => line + '\r\n').join('');
}

/**
 * Write a Meet Manager "Results From MM to TM" HY3 file: the whole meet, every
 * team. Per team: C1, then each swimmer alphabetically with their swims in the
 * order given (E1, E2 with the time and place, G1 splits), then the team's relays,
 * varsity before JV, by event and letter (F1, F2, G1, F3). Every swim must
 * have a result.
 */
export interface WriteOptions {
  /**
   * Keep each team's swimmers and relays in the order given. Meet Manager
   * lists swimmers by name and relays in the order they were entered, so a
   * parsed file is already in order; use this when names were changed after
   * Meet Manager wrote the file (redacted test files), or to keep a file's
   * relay order exactly.
   */
  keepOrder?: boolean;
}

export function writeResultsFile(file: Hy3File, options: WriteOptions = {}): string {
  const course = file.meet.course;
  const out: string[] = [
    headerLine('results', { ...file.header, ...HEADERS.results }, file.header.licensee || (file.teams[0]?.name ?? '')),
    ...meetLines(file.meet),
  ];
  for (const t of file.teams) {
    const byId = validate(t);
    out.push(...teamLines(t));
    for (const s of options.keepOrder ? t.swimmers : [...t.swimmers].sort(rosterOrder)) {
      out.push(swimmerLine(s));
      for (const e of t.entries.filter((e) => e.swimmerId === s.id)) out.push(...entryLines('results', e, s, course));
    }
    const relays = options.keepOrder ? t.relays : [...t.relays].sort(byDivisionThenEvent);
    for (const r of relays) out.push(...relayLines('results', r, t, byId, course));
  }
  return out.map((line) => line + '\r\n').join('');
}
