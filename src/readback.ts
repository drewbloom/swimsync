/**
 * The lineup shown back to the coach, laid out like a Meet Manager meet program:
 * an event's title on one line, then one line for each swimmer or relay. This
 * comes from the file just written, not from what anyone meant to write, so a
 * wrong name shows up here.
 */
import { HIGH_SCHOOL, lastFirst, overLimits, seedShown, type Limits } from './lineup.ts';
import type { Course, Entry, Lineup, MeetEvent, Relay, Stroke } from './hy3/model.ts';

const STROKE: Record<Stroke, string> = { A: 'Freestyle', B: 'Backstroke', C: 'Breaststroke', D: 'Butterfly', E: 'IM', F: 'Diving', G: 'Diving', H: 'Diving' };
const BOARD: Partial<Record<Stroke, string>> = { F: '1 mtr', G: '3 mtr', H: 'Platform' };
const GENDER = { F: 'Girls', M: 'Boys', X: 'Mixed' } as const;
const DIVISION: Record<string, string> = { JV: 'Junior Varsity', VR: 'Varsity' };

/** 109 and up is Meet Manager's "no top age"; 0 is its "no bottom age". */
function ageGroup({ ageMin = 0, ageMax = 109 }: MeetEvent) {
  if (!ageMin && ageMax >= 109) return '';
  if (!ageMin) return `${ageMax} & Under`;
  return ageMax >= 109 ? `${ageMin} & Over` : `${ageMin}-${ageMax}`;
}

export function eventTitle(e: MeetEvent, relay: boolean, course: Course): string {
  const unit = course === 'Y' ? 'Yard' : 'Meter';
  const what = BOARD[e.stroke] ? `${BOARD[e.stroke]} Diving` : `${e.distance} ${unit} ${relay && e.stroke === 'E' ? 'Medley' : STROKE[e.stroke]}${relay ? ' Relay' : ''}`;
  return [`Event ${e.number}`, GENDER[e.gender], ageGroup(e), what, e.division ? (DIVISION[e.division] ?? e.division) : ''].filter(Boolean).join(' ');
}

const seed = (x: Pick<Entry, 'seedTime' | 'exhibition' | 'event'>) => `${x.exhibition ? 'X' : ''}${x.seedTime ? seedShown(x.seedTime, x.event) : 'NT'}`;
const place = (x: Pick<Entry, 'heat' | 'lane'>) => (x.heat ? `H${x.heat} L${x.lane}  ` : '');

/** Heat and lane when they're set. Otherwise fastest first, no-times next, exhibition swims last. */
function swimOrder(a: Entry, b: Entry) {
  return (a.heat ?? 0) - (b.heat ?? 0)
    || (a.lane ?? 0) - (b.lane ?? 0)
    || Number(!!a.exhibition) - Number(!!b.exhibition)
    || (a.seedTime || Infinity) - (b.seedTime || Infinity);
}

const relayOrder = (a: Relay, b: Relay) => (a.heat ?? 0) - (b.heat ?? 0) || (a.lane ?? 0) - (b.lane ?? 0) || a.letter.localeCompare(b.letter);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Far enough in that a swim can't be mistaken for an event's title. */
const ITEM = '    ';

export function readback(l: Lineup, limits: Limits | null = HIGH_SCHOOL): string {
  const byId = new Map(l.swimmers.map((s) => [s.id, s]));
  const year = (id: number) => {
    const s = byId.get(id)!;
    return s.grade ? String(s.grade) : s.classYear || (s.age ? String(s.age) : '');
  };
  const events = new Map<string, { event: MeetEvent; relay: boolean; entries: Entry[]; relays: Relay[] }>();
  const slot = (event: MeetEvent, relay: boolean) => {
    const found = events.get(event.number);
    if (found) return found;
    const fresh = { event, relay, entries: [] as Entry[], relays: [] as Relay[] };
    events.set(event.number, fresh);
    return fresh;
  };
  for (const e of l.entries) slot(e.event, false).entries.push(e);
  for (const r of l.relays) slot(r.event, true).relays.push(r);

  const exhibition = l.entries.filter((e) => e.exhibition).length;
  const out = [
    `${l.meet.name}, ${l.meet.startDate}`,
    `${l.team.name} (${l.team.code}): ${count(l.swimmers.length, 'swimmer', 'swimmers')}, ${count(l.entries.length, 'individual entry', 'individual entries')} (${exhibition} exhibition), ${count(l.relays.length, 'relay', 'relays')}`,
    'X = exhibition. NT = no time.',
    ...(limits ? overLimits(l, limits) : []).map((o) => `OVER THE LIMITS: ${lastFirst(o.swimmer)}, ${count(o.individual.length, 'individual event', 'individual events')} and ${o.all.length} in all`),
  ];
  const ordered = [...events.values()].sort((a, b) => parseInt(a.event.number) - parseInt(b.event.number) || a.event.number.localeCompare(b.event.number));
  for (const { event, relay, entries, relays } of ordered) {
    out.push('', eventTitle(event, relay, l.meet.course));
    const names = entries.map((e) => lastFirst(byId.get(e.swimmerId)!));
    const width = Math.max(0, ...names.map((n) => n.length));
    for (const e of [...entries].sort(swimOrder)) {
      out.push(`${ITEM}${place(e)}${lastFirst(byId.get(e.swimmerId)!).padEnd(width)}  ${year(e.swimmerId).padStart(2)}  ${seed(e).padStart(8)}`.trimEnd());
    }
    for (const r of [...relays].sort(relayOrder)) {
      const legs = r.legs.map((id, i) => `${i + 1}) ${lastFirst(byId.get(id)!)} ${year(id)}`.trimEnd()).join('  ');
      out.push(`${ITEM}${place(r)}${r.letter}  ${seed(r)}  ${legs}`);
    }
  }
  return out.join('\n');
}
