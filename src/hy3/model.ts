import type { Fields } from './codec.ts';

export type Gender = 'F' | 'M';
/** Y yards, S short-course meters, L long-course meters. */
export type Course = 'Y' | 'S' | 'L';
/**
 * A free, B back, C breast, D fly, E IM (individual) or medley (relay).
 * Diving puts the board here: F 1-meter, G 3-meter, H platform.
 */
export type Stroke = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
/** P prelims, F finals (or timed finals), S swim-off. */
export type Round = 'P' | 'F' | 'S';
export type Division = 'JV' | 'VR';

/**
 * Every record built from a parsed file keeps its decoded fields in `raw`, so
 * columns we haven't named survive a round trip. Writers start from defaults,
 * lay `raw` over them, then the named properties over that, so edits win.
 */

export interface FileHeader {
  fileType: string;
  description: string;
  vendor: string;
  software: string;
  /** MMDDYYYY as written in the file. */
  date: string;
  /** ' 9:12 AM' as written in the file. */
  time: string;
  licensee: string;
}

export interface MeetInfo {
  name: string;
  facility: string;
  /** ISO dates (YYYY-MM-DD). */
  startDate: string;
  endDate: string;
  ageUpDate?: string;
  course: Course;
  /** Feet. Meet Manager writes 0 for sea level or unknown, which reads as undefined. */
  altitude?: number;
  /** The two lines Meet Manager prints under the meet name ("Hosted by ...", "@ <pool>"). */
  notes?: string;
  location?: string;
  sanction?: string;
  /** Meet Set-up's Meet Type: '01' standard, '02' divisions by event (Iowa duals), '03' by team, '04' by entry, '05' flighted, '06' time standards. */
  divisions?: string;
  /** '01' age group, '02' senior/open, '03' high school, '04' college, '05' YMCA, '06' masters, '07' disabled. */
  meetClass?: string;
  /** '1' standard, '2' two-team dual, '3' three or more teams. */
  meetStyle?: string;
  raw?: { b1?: Fields; b2?: Fields };
}

export interface TeamInfo {
  code: string;
  name: string;
  shortName?: string;
  lsc?: string;
  contact1?: string;
  contact2?: string;
  /** From the C2 line, when the file has one. */
  address?: TeamAddress;
  /** From the C3 line, when the file has one. */
  phone?: TeamPhone;
  raw?: Fields;
}

export interface TeamAddress {
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
}

export interface TeamPhone {
  contactName?: string;
  dayPhone?: string;
  eveningPhone?: string;
  fax?: string;
  email?: string;
}

export interface Swimmer {
  /** The meet roster id that entries and relays point at. Unique within a file. */
  id: number;
  gender: Gender;
  lastName: string;
  firstName: string;
  nickname?: string;
  middleInitial?: string;
  usasId?: string;
  /** 'USA', or blank. */
  citizenship?: string;
  /** Team Manager's own athlete number. Optional; Meet Manager doesn't require it. */
  teamId?: number;
  /** ISO date. */
  dob?: string;
  /** Meet Manager writes 0 when there's no birth date; that reads as undefined. */
  age?: number;
  /** High-school grade, 9-12, when the class column says one. */
  grade?: number;
  /** The class column as the file spells it: '9'-'12', 'FR'/'SO'/'JR'/'SR', or a team's own ('F'). */
  classYear?: string;
  raw?: Fields;
}

export interface MeetEvent {
  /** As the host's meet program numbers it. May end in a letter ('13F', '37A'). */
  number: string;
  /** X for a mixed event. */
  gender: Gender | 'X';
  /** How the program labels the gender: 'G' girls, 'B' boys, 'W' women, 'M' men, 'X' mixed. Defaults to girls/boys. */
  genderLabel?: string;
  distance: number;
  stroke: Stroke;
  /** A high-school division; other meets have their own ('SW' at a YMCA meet). */
  division?: Division | string;
  /** The division's place in the meet's division list: 1 varsity, 2 JV in high school meets. 0 with no divisions. */
  divisionNumber?: number;
  ageMin?: number;
  ageMax?: number;
  /** Entry fee for the event. 0 in high-school files. */
  fee?: number;
  /** E1/F1 col 96: blank, or 'T' (time trial). hytek-parser lists T/S/O/D. */
  eventType?: string;
}

export interface Split {
  /** As the file numbers it: lengths swum, so 2 is 50 yards in a 25-yard pool. */
  number: number;
  /** Cumulative seconds. */
  time: number;
}

export interface SwimResult {
  /** Which round this swim was. Meet Manager writes a separate E1 for each round a swimmer swims. */
  round?: Round;
  /** Seconds: the official time, from the touchpad. 0 for a no-show, and for some DQs. */
  time: number;
  /** E2 col 13: 'Q' disqualified, 'R' no-show, 'S' scratch, 'F' false start, 'D' did not finish. */
  timeCode?: string;
  dq?: { code?: string; reason?: string; detail?: string };
  course?: string;
  /** Overall place; 0 for an exhibition swim. */
  place?: number;
  heatPlace?: number;
  points?: number;
  /** What the touchpad read. Usually `time`; differs when the official time came from the buttons. */
  padTime?: number;
  /**
   * Backup buttons 1-3, as timed: 0 for a button with no time, trailing zeros
   * left off, [] for none. Left unset, the writer takes button 1 to have
   * matched the official time.
   */
  buttonTimes?: number[];
  /** ISO date of the swim, when the file gives one. */
  date?: string;
  /**
   * Reaction times as written: one for a swim, four for a relay (the leadoff's
   * start, then each takeover, negative for an early leave). Sentinels are kept
   * as written: '+0.00', 'NRT'.
   */
  reactions?: string[];
  /** E2 col 96 / F2 col 111: 'A', 'K', '?'. Meaning unknown. */
  altTimeCode?: string;
  splits?: Split[];
}

export interface Entry {
  swimmerId: number;
  event: MeetEvent;
  /** Seconds; 0 means no time. */
  seedTime?: number;
  seedCourse?: Course;
  /** Meet Manager's conversion of a seed swum in another course. Meet Manager sometimes writes only the course. */
  convertedSeed?: { time: number; course?: Course };
  exhibition?: boolean;
  heat?: number;
  lane?: number;
  /** Present when read from a results file. */
  result?: SwimResult;
  raw?: { e1?: Fields; e2?: Fields };
}

export interface RelayLeg {
  swimmerId: number;
  round: string;
  /** 1-4 swim; Meet Manager numbers alternates 5-8. */
  order: number;
}

export interface Relay {
  letter: string;
  event: MeetEvent;
  /** Swimmer ids in swim order, for the relay's own round (finals unless it only swam prelims). */
  legs: number[];
  /** Every F3 slot as the file has it, prelim and finals lineups both; [] when the file names no legs. Only set when parsed. */
  legSlots?: RelayLeg[];
  seedTime?: number;
  seedCourse?: Course;
  /** Meet Manager's conversion of a seed swum in another course. Meet Manager sometimes writes only the course. */
  convertedSeed?: { time: number; course?: Course };
  exhibition?: boolean;
  heat?: number;
  lane?: number;
  result?: SwimResult;
  raw?: { f1?: Fields; f2?: Fields; f3?: Fields };
}

export interface TeamRoster extends TeamInfo {
  swimmers: Swimmer[];
  entries: Entry[];
  relays: Relay[];
}

/** What parseHy3 returns: any HY3 file, entries or results, one team or many. */
export interface Hy3File {
  header: FileHeader;
  meet: MeetInfo;
  teams: TeamRoster[];
}

/** What a coach builds: one team's lineup for one meet. */
export interface Lineup {
  header?: Partial<FileHeader>;
  meet: MeetInfo;
  team: TeamInfo;
  swimmers: Swimmer[];
  entries: Entry[];
  relays: Relay[];
}
