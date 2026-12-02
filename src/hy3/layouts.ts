/**
 * Column layouts for the HY3 record types SwimSync reads and writes.
 *
 * Columns are 1-based, as in the SwimComm/hytek-parser
 * source. Every line is 128 characters of body plus a 2-character checksum.
 * Fields named `uNN` hold values whose meaning we haven't pinned down; they are
 * kept so files round-trip, and their observed values are noted.
 */

export type Align = 'L' | 'R';

export interface Field {
  col: number;
  len: number;
  /** L: value starts at col, padded right. R: value ends at col+len-1, padded left. */
  align: Align;
}

export type Layout = Record<string, Field>;

const L = (col: number, len: number): Field => ({ col, len, align: 'L' });
const R = (col: number, len: number): Field => ({ col, len, align: 'R' });

/** Column 3 onward of an F3 relay-leg block; each leg is 13 characters wide. */
function relayLegs(count: number): Layout {
  const out: Layout = {};
  for (let i = 0; i < count; i++) {
    const o = 3 + i * 13;
    const n = i + 1;
    out[`leg${n}Gender`] = L(o, 1);
    out[`leg${n}Id`] = R(o + 1, 5);
    out[`leg${n}Abbrev`] = L(o + 6, 5);
    /** Which lineup the slot is in: 'F' finals, 'P' prelims. One F3 line can hold both. */
    out[`leg${n}Round`] = L(o + 11, 1);
    out[`leg${n}Order`] = L(o + 12, 1);
  }
  return out;
}

/** G1 split blocks from column 3, 11 characters each: round, split number, cumulative time. */
export const SPLITS_PER_LINE = 11;
function splitBlocks(): Layout {
  const out: Layout = {};
  for (let i = 0; i < SPLITS_PER_LINE; i++) {
    const o = 3 + i * 11;
    const n = i + 1;
    out[`split${n}Round`] = L(o, 1);
    out[`split${n}Number`] = R(o + 1, 2); // 2, 4, 6... in a 25-yard pool: lengths swum
    out[`split${n}Time`] = R(o + 3, 8);
  }
  return out;
}

/** E2 and F2 share their first 82 columns: a seed (entries) or a result (results). */
const swimResult: Layout = {
  resultType: L(3, 1), // 'F' finals, 'P' prelims
  time: R(4, 8),
  course: L(12, 1),
  timeCode: L(13, 1),
  dqCode: L(14, 2),
  exhibition: L(16, 1), // 'X' on exactly the swims whose E1/F1 is marked exhibition
  u17: R(17, 4), // ' ' or '0'
  heat: R(21, 3),
  lane: R(24, 3),
  heatPlace: R(27, 3),
  overallPlace: R(30, 4),
  u34: R(34, 3), // ' ' or '0'
  // Results only. Right-aligned at the columns Meet Manager 8 writes them;
  // hytek-parser reads them at slightly different offsets, which trim the same.
  button1: R(37, 8),
  button2: R(45, 8),
  button3: R(53, 8),
  padTime: R(66, 8),
  backup: R(75, 8),
};

export const layouts: Record<string, Layout> = {
  A1: {
    fileType: L(3, 2), // '01' Merge Meet Entries, '07' Results From MM to TM
    description: L(5, 25),
    vendor: L(30, 15),
    software: L(45, 14),
    date: L(59, 8), // MMDDYYYY
    time: R(68, 8), // ' 9:12 AM'
    licensee: L(76, 53),
  },
  B1: {
    meetName: L(3, 45),
    facility: L(48, 45),
    startDate: L(93, 8),
    endDate: L(101, 8),
    ageUpDate: L(109, 8),
    altitude: R(117, 4),
  },
  B2: {
    // Two free-text lines MM prints under the meet name: "Hosted by ...", "@ <pool>, <city>".
    notes: L(3, 45),
    location: L(48, 45),
    u93: L(93, 2), // '01' in Meet Manager's own files
    // The Meet Set-up choices, in the order Meet Manager lists them :
    divisions: L(95, 2), // Meet Type: '01' standard, '02' divisions by event, '03' by team, '04' by entry, '05' flighted, '06' time standards
    meetClass: L(97, 2), // '01' age group, '02' senior/open, '03' high school, '04' college, '05' YMCA, '06' masters, '07' disabled
    course: L(99, 1), // 'Y' yards, 'L' long-course meters, 'S' short-course meters
    meetStyle: L(100, 1), // '1' standard, '2' two-team dual, '3' three or more teams
    meetFee: R(101, 6), // '5.50', '15.00'...; '0.00' in high-school files. Probably a per-swimmer surcharge
    u107: L(107, 1), // 'Y' in Team Manager's entries files; blank in Meet Manager's
    sanction: L(109, 20), // '07-126', 'USA-S NC 13051AP'
  },
  C1: {
    teamCode: L(3, 5),
    teamName: L(8, 30),
    shortName: L(38, 16),
    lsc: L(54, 2),
    contact1: L(56, 30),
    contact2: L(86, 30),
    u116: R(116, 4), // '0'
    u120: R(120, 3), // '0'; '3' on one club team
  },
  /** Team address. Follows the C1 it belongs to. */
  C2: {
    address1: L(3, 30),
    address2: L(33, 30),
    city: L(63, 30),
    state: L(93, 2),
    zip: L(95, 10),
    country: L(105, 3),
    registration: L(109, 3), // 'USS' in Team Manager's files: the body the team registers with
  },
  /** Team contact numbers. Follows C2. */
  C3: {
    contactName: L(3, 30),
    dayPhone: L(33, 20),
    eveningPhone: L(53, 20),
    fax: L(73, 20),
    email: L(93, 36),
  },
  D1: {
    gender: L(3, 1),
    id: R(4, 5), // the meet's roster id; E1 and F3 point at it
    lastName: L(9, 20),
    firstName: L(29, 20),
    nickname: L(49, 20),
    middleInitial: L(69, 1),
    usasId: L(70, 14),
    teamId: R(84, 5), // Team Manager's own athlete number; optional
    dob: L(89, 8),
    age: R(97, 3), // '0' when there's no birth date, as in every high-school file
    classYear: L(100, 2), // high-school class: '9'-'12', or 'FR' 'SO' 'JR' 'SR'
    u103: R(103, 3), // '0'
    citizenship: L(113, 3),
    status: L(125, 1), // 'N'
  },
  E1: {
    gender: L(3, 1),
    id: R(4, 5),
    abbrev: L(9, 5), // first five letters of the last name
    eventGender: L(14, 1),
    eventGenderAge: L(15, 1), // 'G' girls, 'B' boys
    distance: R(16, 6),
    stroke: L(22, 1), // A free, B back, C breast, D fly, E IM
    ageMin: R(23, 3),
    ageMax: R(26, 3),
    // The division's number in the meet's division list: '1' varsity, '2' JV in
    // both high-school files, '13' for a YMCA meet's 'SW', '0' with no divisions.
    divisionCode: R(29, 3),
    u32: L(32, 1), // '1' entries; 'S' results; 'A' in one MM 3.0 file
    fee: R(33, 6),
    eventNumber: R(39, 4),
    convertedSeed: R(43, 8),
    convertedSeedCourse: L(51, 1),
    seedTime: R(52, 8),
    seedCourse: L(60, 1),
    points: R(61, 8), // dual-meet points in results files (6-4-3-2-1); '0.00' in entries
    u69: R(69, 8), // '0.00'
    divisionAlt: L(77, 2), // a division name here instead of col 92 in one MM 6.0 file ('JV')
    u79: L(79, 1), // '0' entries, blank results; '0'-'2' in one MM 2.0 file
    unseeded: L(80, 1), // 'Y' on exactly the entries with no E2 heat/lane line, else 'N'
    u81: L(81, 1), // 'N'
    exhibition: L(84, 1), // 'X'
    division: L(92, 2), // 'JV' or 'VR'; 'SW' at a YMCA meet
    eventType: L(96, 1), // blank, or 'T' (time trial) per hytek-parser: T/S/O/D
    u97: L(97, 1), // 'N'; 'Y' on some long-course swims
  },
  E2: {
    ...swimResult,
    reaction: R(83, 5), // start reaction, '0.65'; '+0.00' or blank when not timed
    date: L(88, 8),
    altTimeCode: L(96, 1), // 'A', 'K', '?'
    u100: L(100, 1), // '0' in two MM 7-8 long-course files
    u123: L(123, 1), // '0' finals, blank prelims
  },
  F1: {
    teamCode: L(3, 5),
    relayLetter: L(8, 1),
    u9: R(9, 4), // '0'
    relayGender: L(13, 1),
    eventGender: L(14, 1),
    eventGenderAge: L(15, 1),
    distance: R(16, 6),
    stroke: L(22, 1),
    ageMin: R(23, 3),
    ageMax: R(26, 3),
    divisionCode: R(29, 3),
    u32: L(32, 1), // 'U' entries, 'S' results
    fee: R(33, 6),
    eventNumber: R(39, 4),
    convertedSeed: R(43, 8),
    convertedSeedCourse: L(51, 1),
    seedTime: R(52, 8),
    seedCourse: L(60, 1),
    points: R(61, 8), // relay points in results files (8-4-2)
    u69: R(69, 8),
    divisionAlt: L(77, 2),
    u79: L(79, 1), // '0' entries, blank results
    u80: L(80, 1), // 'N'
    u81: L(81, 1), // 'N'
    exhibition: L(84, 1),
    legCount: L(85, 1), // '4'
    division: L(92, 2),
    eventType: L(96, 1),
    u97: L(97, 1), // 'N'
    relayLetter2: L(98, 1),
  },
  F2: {
    ...swimResult,
    // The leadoff's start, then each takeover, which is negative for an early
    // leave. 'NRT' when not timed.
    reaction1: R(83, 5),
    reaction2: R(88, 5),
    reaction3: R(93, 5),
    reaction4: R(98, 5),
    date: L(103, 8),
    altTimeCode: L(111, 1),
    u114: R(114, 2), // '0', '47'
    u123: L(123, 1),
  },
  F3: relayLegs(8),
  G1: splitBlocks(),
  /** DQ reason, after the E2/F2 it explains: the DQ code again, then the text. */
  H1: { dqCode: L(3, 2), reason: L(5, 124) },
  /** A second line of DQ detail. */
  H2: { dqCode: L(3, 2), detail: L(5, 124) },
};
