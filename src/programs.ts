/**
 * Event programs a lineup can name instead of listing EVENT lines. The order of
 * events is the high school standard; how a meet numbers them depends on whether
 * it has diving, how it pairs JV with varsity, and whether girls and boys share it.
 * A host's own numbering always wins: these are for when there's nothing from the host.
 */
import type { Division, MeetEvent, Stroke } from './hy3/model.ts';

export interface ProgramEvent {
  event: MeetEvent;
  relay: boolean;
}

type Row = readonly [distance: number, stroke: Stroke, relay: boolean];
type Gender = 'F' | 'M';

const BEFORE_DIVING: readonly Row[] = [
  [200, 'E', true],
  [200, 'A', false],
  [200, 'E', false],
  [50, 'A', false],
];
const DIVING: Row = [0, 'F', false];
const AFTER_DIVING: readonly Row[] = [
  [100, 'D', false],
  [100, 'A', false],
  [500, 'A', false],
  [200, 'A', true],
  [100, 'B', false],
  [100, 'C', false],
  [400, 'A', true],
];

/** Each row is an event for every gender and division named, in that order, numbered straight through. */
function highSchool(genders: readonly Gender[], diving: boolean, divisions: readonly (Division | undefined)[]): ProgramEvent[] {
  const rows = [...BEFORE_DIVING, ...(diving ? [DIVING] : []), ...AFTER_DIVING];
  const each = genders.flatMap((gender) => divisions.map((division) => ({ gender, division })));
  return rows.flatMap(([distance, stroke, relay], r) =>
    each.map(({ gender, division }, i) => ({
      event: { number: String(r * each.length + i + 1), gender, distance, stroke, ...(division ? { division } : {}) },
      relay,
    })),
  );
}

const GENDERS: Record<string, readonly Gender[]> = { girls: ['F'], boys: ['M'], 'girls-first': ['F', 'M'], 'boys-first': ['M', 'F'] };
const LAYOUTS: Record<string, readonly (Division | undefined)[]> = { 'jv-first': ['JV', 'VR'], 'varsity-first': ['VR', 'JV'], 'varsity-only': [undefined] };
const DIVING_WORDS: Record<string, boolean> = { diving: true, 'no-diving': false };
const SINGLE_GENDER = ['girls', 'boys'];

/** The 24-event Iowa girls' dual-meet program, with diving as events 9 and 10. */
export const IOWA_GIRLS_DUAL = highSchool(['F'], true, LAYOUTS['jv-first']!);
/** The Iowa boys' program: the same order with no diving, so 22 events. */
export const IOWA_BOYS_DUAL = highSchool(['M'], false, LAYOUTS['jv-first']!);

const NAMED: Record<string, { events: ProgramEvent[]; words: string }> = {
  'iowa-girls-dual': { events: IOWA_GIRLS_DUAL, words: 'high-school girls diving jv-first' },
  'iowa-boys-dual': { events: IOWA_BOYS_DUAL, words: 'high-school boys no-diving jv-first' },
};

const SAY = 'A program is high-school, then girls, boys, girls-first or boys-first, then diving or no-diving, then jv-first, varsity-first or varsity-only.';
const OWN_LIST = "Only high school programs are built in. For any other meet, write EVENT lines from the host's event list or a past file of that meet.";

/** A program from the words that describe the meet, in any order. Anything missing changes the numbers, so it's asked for. */
export function resolveProgram(text: string): { events: ProgramEvent[] } | { problem: string } {
  const words = text.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return { problem: SAY };
  const name = words.find((w) => w in NAMED);
  if (name && words.length === 1) return { events: NAMED[name]!.events };
  if (name) return { problem: `${name} is already a whole program (${NAMED[name]!.words}), so it can't take more words. For a different meet, write out its words: high-school, then girls, boys, girls-first or boys-first, then diving or no-diving, then jv-first, varsity-first or varsity-only.` };
  const known = (w: string) => w === 'high-school' || w in GENDERS || w in LAYOUTS || w in DIVING_WORDS;
  if (!words.includes('high-school')) {
    const given = words.filter(known);
    return { problem: given.length ? `A program starts with high-school, as in high-school ${given.join(' ')}. If this isn't a high school meet, write EVENT lines from the host's event list.` : OWN_LIST };
  }
  const unknown = words.filter((w) => !known(w));
  if (unknown.length) return { problem: `This program has words it doesn't know: ${unknown.join(', ')}. ${SAY}` };
  const genders = words.filter((w) => w in GENDERS);
  const divings = words.filter((w) => w in DIVING_WORDS);
  const layouts = words.filter((w) => w in LAYOUTS);
  if (genders.length > 1) return { problem: `This program says both ${genders.join(' and ')}. For a meet with both girls and boys, say girls-first or boys-first (which goes first in each event).` };
  if (divings.length > 1) return { problem: 'This program says both diving and no-diving. Keep the one that fits the meet.' };
  if (layouts.length > 1) return { problem: `This program says both ${layouts.join(' and ')}. Keep the one that fits the meet.` };
  const [gender] = genders;
  const [diving] = divings;
  const [layout] = layouts;
  if (!gender) return { problem: 'Say girls, boys, or for a meet with both, girls-first or boys-first (which goes first in each event).' };
  if (!diving) return { problem: "Say diving or no-diving. Ask the coach: it changes every event number after the 50 free." };
  const combined = !SINGLE_GENDER.includes(gender);
  if (combined && layout && layout !== 'varsity-only') return { problem: "A meet with both girls and boys and JV is numbered by its host. Write EVENT lines from the host's event list." };
  if (!combined && !layout) return { problem: 'Say jv-first, varsity-first or varsity-only. Ask the coach, or check the host\'s event list: it changes every event number.' };
  return { events: highSchool(GENDERS[gender]!, DIVING_WORDS[diving]!, LAYOUTS[layout ?? 'varsity-only']!) };
}

/** Every program, by the words that name it. */
export const ALL_PROGRAMS: Record<string, ProgramEvent[]> = Object.fromEntries([
  ...SINGLE_GENDER.flatMap((g) =>
    Object.keys(DIVING_WORDS).flatMap((d) => Object.keys(LAYOUTS).map((l) => `high-school ${g} ${d} ${l}`)),
  ),
  ...['girls-first', 'boys-first'].flatMap((g) => Object.keys(DIVING_WORDS).map((d) => `high-school ${g} ${d}`)),
].map((words) => [words, (resolveProgram(words) as { events: ProgramEvent[] }).events]));
