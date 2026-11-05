import { decodeLine, type Fields } from './codec.ts';
import { fromHyDate, fromHyGrade, fromHyTime, optNumber } from './format.ts';
import type {
  Course,
  Division,
  Entry,
  FileHeader,
  Gender,
  Hy3File,
  MeetEvent,
  MeetInfo,
  Relay,
  RelayLeg,
  Round,
  Split,
  Stroke,
  Swimmer,
  SwimResult,
  TeamRoster,
} from './model.ts';

function event(f: Fields): MeetEvent {
  return {
    number: f.eventNumber!.trim(), // a results file ends it a column early
    gender: f.eventGender as Gender | 'X',
    genderLabel: f.eventGenderAge || undefined,
    distance: Number(f.distance),
    stroke: f.stroke as Stroke,
    // MM 8 writes the division at col 92; one MM 6.0 file has it at col 77.
    division: (f.division || f.divisionAlt || undefined) as Division | undefined,
    divisionNumber: optNumber(f.divisionCode),
    ageMin: optNumber(f.ageMin),
    ageMax: optNumber(f.ageMax),
    fee: optNumber(f.fee),
    eventType: f.eventType || undefined,
  };
}

/** Set only when Meet Manager converted the seed to another course, or wrote a course with no seed. */
function convertedSeed(f: Fields): Entry['convertedSeed'] {
  const time = fromHyTime(f.convertedSeed!);
  const course = (f.convertedSeedCourse || undefined) as Course | undefined;
  if (time === fromHyTime(f.seedTime!) && course === (f.seedCourse || undefined)) return undefined;
  return { time, course };
}

/** Drop trailing empty values (0 or ''). */
function dropTrailing<T>(xs: T[]): T[] {
  let n = xs.length;
  while (n > 0 && !xs[n - 1]) n--;
  return xs.slice(0, n);
}

/** One reaction time on an E2, four on an F2; undefined when none was timed. */
function reactions(f: Fields): string[] | undefined {
  const all = dropTrailing('reaction' in f ? [f.reaction!] : [f.reaction1!, f.reaction2!, f.reaction3!, f.reaction4!]);
  return all.length ? all : undefined;
}

function swimmer(f: Fields): Swimmer {
  return {
    id: Number(f.id),
    gender: f.gender as Gender,
    lastName: f.lastName!,
    firstName: f.firstName!,
    nickname: f.nickname || undefined,
    middleInitial: f.middleInitial || undefined,
    usasId: f.usasId || undefined,
    citizenship: f.citizenship || undefined,
    teamId: optNumber(f.teamId),
    dob: fromHyDate(f.dob!),
    age: optNumber(f.age) || undefined,
    grade: fromHyGrade(f.classYear!),
    classYear: f.classYear || undefined,
    raw: f,
  };
}

/**
 * E2/F2 carry the heat and lane, and in a results file the swim itself. An
 * entries file's E2 has no time and no time code, so it makes no result.
 */
function placement(f: Fields, points: string | undefined) {
  const time = fromHyTime(f.time!);
  const result: SwimResult | undefined =
    time > 0 || f.timeCode
      ? {
          round: (f.resultType || undefined) as Round | undefined,
          time,
          timeCode: f.timeCode || undefined,
          ...(f.dqCode ? { dq: { code: f.dqCode } } : {}),
          course: f.course || undefined,
          place: optNumber(f.overallPlace),
          heatPlace: optNumber(f.heatPlace),
          points: optNumber(points),
          padTime: optNumber(f.padTime),
          buttonTimes: dropTrailing([f.button1, f.button2, f.button3].map((t) => fromHyTime(t!))),
          date: fromHyDate(f.date!),
          reactions: reactions(f),
          altTimeCode: f.altTimeCode || undefined,
        }
      : undefined;
  return { heat: optNumber(f.heat), lane: optNumber(f.lane), result };
}

const blankToUndefined = <T extends Fields>(f: T) =>
  Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as Partial<T>;

function splits(f: Fields): Split[] {
  const out: Split[] = [];
  for (let n = 1; f[`split${n}Number`]; n++) {
    out.push({ number: Number(f[`split${n}Number`]), time: fromHyTime(f[`split${n}Time`]!) });
  }
  return out;
}

function legSlots(f: Fields): RelayLeg[] {
  const out: RelayLeg[] = [];
  for (let n = 1; f[`leg${n}Gender`] !== undefined; n++) {
    if (!f[`leg${n}Id`]) continue;
    out.push({ swimmerId: Number(f[`leg${n}Id`]), round: f[`leg${n}Round`]!, order: Number(f[`leg${n}Order`]) });
  }
  return out;
}

/** The swimmers who swam the relay's own round, in order. Alternates (5-8) aren't legs. */
export function legsFor(slots: RelayLeg[], round: string | undefined): number[] {
  const rounds = new Set(slots.map((s) => s.round));
  const pick = round && rounds.has(round) ? round : rounds.has('F') ? 'F' : [...rounds][0];
  return slots
    .filter((s) => s.round === pick && s.order <= 4)
    .sort((a, b) => a.order - b.order)
    .map((s) => s.swimmerId);
}

/** Read any HY3 file: Meet Manager entries or results, Team Manager exports. */
export interface ParseOptions {
  /** Called for a record type this reader doesn't know, instead of throwing, so a coach's newer file still reads. */
  onUnknownRecord?: (type: string, line: string) => void;
}

export function parseHy3(text: string, options: ParseOptions = {}): Hy3File {
  let header: FileHeader | undefined;
  let meet: MeetInfo | undefined;
  const teams: TeamRoster[] = [];
  let team: TeamRoster | undefined;
  let lastEntry: Entry | undefined;
  let lastRelay: Relay | undefined;
  /** The swim a G1 split line or an H1/H2 DQ line belongs to. */
  let lastResult: SwimResult | undefined;

  const needTeam = (type: string) => {
    if (!team) throw new Error(`${type} line before any C1 team line`);
    return team;
  };

  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const { type, fields: f } = decodeLine(line);
    switch (type) {
      case 'A1':
        header = {
          fileType: f.fileType!,
          description: f.description!,
          vendor: f.vendor!,
          software: f.software!,
          date: f.date!,
          time: f.time!,
          licensee: f.licensee!,
        };
        break;
      case 'B1':
        meet = {
          name: f.meetName!,
          facility: f.facility!,
          startDate: fromHyDate(f.startDate!)!,
          endDate: fromHyDate(f.endDate!)!,
          ageUpDate: fromHyDate(f.ageUpDate!),
          course: 'Y',
          altitude: optNumber(f.altitude) || undefined,
          raw: { b1: f },
        };
        break;
      case 'B2':
        if (!meet) throw new Error('B2 line before B1');
        meet.course = (f.course || 'Y') as Course;
        meet.notes = f.notes || undefined;
        meet.location = f.location || undefined;
        meet.sanction = f.sanction || undefined;
        meet.divisions = f.divisions || undefined;
        meet.meetClass = f.meetClass || undefined;
        meet.meetStyle = f.meetStyle || undefined;
        meet.raw = { ...meet.raw, b2: f };
        break;
      case 'C2':
        needTeam(type).address = blankToUndefined(f);
        break;
      case 'C3':
        needTeam(type).phone = blankToUndefined(f);
        break;
      case 'C1': {
        // Meet Manager repeats C1 before every relay leg; only the first one opens a team.
        team = teams.find((t) => t.code === f.teamCode);
        if (!team) {
          team = {
            code: f.teamCode!,
            name: f.teamName!,
            shortName: f.shortName || undefined,
            lsc: f.lsc || undefined,
            contact1: f.contact1 || undefined,
            contact2: f.contact2 || undefined,
            raw: f,
            swimmers: [],
            entries: [],
            relays: [],
          };
          teams.push(team);
        }
        break;
      }
      case 'D1': {
        const t = needTeam(type);
        // Relays re-declare each leg's D1; keep the first.
        if (!t.swimmers.some((s) => s.id === Number(f.id))) t.swimmers.push(swimmer(f));
        break;
      }
      case 'E1': {
        const t = needTeam(type);
        lastEntry = {
          swimmerId: Number(f.id),
          event: event(f),
          seedTime: fromHyTime(f.seedTime!),
          seedCourse: (f.seedCourse || undefined) as Course | undefined,
          convertedSeed: convertedSeed(f),
          exhibition: f.exhibition === 'X',
          raw: { e1: f },
        };
        t.entries.push(lastEntry);
        lastResult = undefined;
        break;
      }
      case 'E2':
        if (!lastEntry) throw new Error('E2 line before any E1');
        if (lastEntry.raw?.e2) throw new Error('Two E2 lines for one E1');
        Object.assign(lastEntry, placement(f, lastEntry.raw?.e1?.points));
        lastEntry.raw = { ...lastEntry.raw, e2: f };
        lastResult = lastEntry.result;
        break;
      case 'F1': {
        const t = needTeam(type);
        lastRelay = {
          letter: f.relayLetter!,
          event: event(f),
          legs: [],
          legSlots: [], // stays empty if the relay has no F3 line
          seedTime: fromHyTime(f.seedTime!),
          seedCourse: (f.seedCourse || undefined) as Course | undefined,
          convertedSeed: convertedSeed(f),
          exhibition: f.exhibition === 'X',
          raw: { f1: f },
        };
        t.relays.push(lastRelay);
        lastResult = undefined;
        break;
      }
      case 'F2':
        if (!lastRelay) throw new Error('F2 line before any F1');
        if (lastRelay.raw?.f2) throw new Error('Two F2 lines for one F1');
        Object.assign(lastRelay, placement(f, lastRelay.raw?.f1?.points));
        lastRelay.raw = { ...lastRelay.raw, f2: f };
        lastResult = lastRelay.result;
        break;
      case 'F3': {
        if (!lastRelay) throw new Error('F3 line before any F1');
        if (lastRelay.raw?.f3) throw new Error('Two F3 lines for one F1');
        const slots = legSlots(f);
        lastRelay.legSlots = slots;
        lastRelay.legs = legsFor(slots, lastRelay.result?.round ?? (lastRelay.raw?.f2?.resultType || undefined));
        lastRelay.raw = { ...lastRelay.raw, f3: f };
        break;
      }
      case 'G1':
        if (!lastResult) throw new Error('G1 split line before any swim with a time');
        // A long swim continues its splits on another G1 line.
        lastResult.splits = [...(lastResult.splits ?? []), ...splits(f)];
        break;
      case 'H1':
      case 'H2': {
        if (!lastResult) throw new Error(`${type} DQ line before any swim`);
        const dq = (lastResult.dq ??= { code: f.dqCode || undefined });
        if (type === 'H1') dq.reason = f.reason || undefined;
        else dq.detail = f.detail || undefined;
        break;
      }
      default:
        if (!options.onUnknownRecord) throw new Error(`Unknown HY3 record type ${type}`);
        options.onUnknownRecord(type, line);
    }
  }
  if (!header || !meet) throw new Error('Not an HY3 file: missing A1 or B1 line');
  return { header, meet, teams };
}
