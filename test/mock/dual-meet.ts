/**
 * A made-up high school girls' dual meet, for testing files in Meet Manager
 * without anyone's real students: Hallucination High School (host, odd lanes)
 * against Overfit Academy (guest, even lanes).
 *
 * It builds what each coach would hand Meet Manager (a lineup per team, with
 * seed times, heats and lanes) and then "swims" the meet to make a results
 * file. Everything comes from a seeded random generator, so the same seed
 * always gives the same meet, byte for byte.
 *
 * Lineups follow Iowa high school dual-meet practice: at most two individual
 * events and four events in all per swimmer; scoring swims in the last heat,
 * extra JV swimmers as exhibition in the heats before it; individual places
 * 1-5 score 6-4-3-2-1; each team's two fastest relays score, 8-4-2.
 */
import type { Division, Entry, FileHeader, Hy3File, Lineup, MeetEvent, MeetInfo, Relay, Split, Stroke, Swimmer, TeamInfo } from '../../src/hy3/model.ts';
import { IOWA_GIRLS_DUAL, type ProgramEvent } from '../../src/programs.ts';

/** Mulberry32: small, fast, and the same everywhere. */
function rng(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)]!;
  const shuffle = <T>(xs: readonly T[]) => {
    const out = [...xs];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  };
  return { next, normal, pick, shuffle };
}
type Rng = ReturnType<typeof rng>;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Times for a fast high school girl; slower swimmers scale up from these. */
const BASE_TIME: Record<string, number> = {
  '50A': 24.8,
  '100A': 54.5,
  '200A': 119,
  '500A': 322,
  '100B': 60.5,
  '100C': 68.5,
  '100D': 60,
  '200E': 133,
};
const key = (e: Pick<MeetEvent, 'distance' | 'stroke'>) => `${e.distance}${e.stroke}`;

interface Athlete {
  swimmer: Swimmer;
  division: Division;
  diver: boolean;
  /** 0 is the fastest swimmer on either team, 1 the slowest. */
  ability: number;
  /** Per-stroke adjustment (negative is faster), plus one for distance free. */
  knack: Record<Stroke | 'distance', number>;
}

const timeFor = (a: Athlete, e: Pick<MeetEvent, 'distance' | 'stroke'>) =>
  BASE_TIME[key(e)]! * (1 + 0.3 * a.ability + a.knack[e.stroke] + (e.distance >= 500 ? a.knack.distance : 0));

interface TeamPlan {
  info: TeamInfo;
  lastNames: readonly string[];
  varsity: number;
  jv: number;
  /** Divers per division. */
  divers: number;
  individualsPerEvent: number;
  relaysPerEvent: number;
  /** Lanes in order of preference: fastest swimmer gets the first. */
  lanes: readonly number[];
  firstId: number;
}

const FIRST_NAMES = [
  'Ava', 'Mia', 'Emma', 'Olivia', 'Sophia', 'Harper', 'Evelyn', 'Abigail', 'Ella', 'Avery',
  'Scarlett', 'Grace', 'Chloe', 'Lily', 'Nora', 'Zoe', 'Hazel', 'Aria', 'Riley', 'Layla',
  'Stella', 'Ellie', 'Paisley', 'Audrey', 'Claire', 'Lucy', 'Piper', 'Ruby', 'Ivy', 'Quinn',
  'Sadie', 'Maya', 'Leah', 'Naomi', 'Elena', 'Josie', 'Reese', 'Molly', 'Tessa', 'Wren',
] as const;

const HALLUCINATION: TeamPlan = {
  info: { code: 'HALL', name: 'Hallucination High School', shortName: 'Hallucination', lsc: 'IA' },
  lastNames: [
    'Token', 'Prompt', 'Vector', 'Tensor', 'Gradient', 'Softmax', 'Lambda', 'Kernel', 'Cache', 'Pixel',
    'Bias', 'Epoch', 'Batch', 'Logit', 'Sigmoid', 'Dropout', 'Pipeline', 'Backprop', 'Embedding', 'Attention',
    'Encoder', 'Decoder', 'Sampler', 'Temperature', 'Context', 'Weights', 'Neuron', 'Layer', 'Transformer', 'Inference',
    'Checkpoint', 'Tokenizer', 'Latent', 'Diffusion', 'Perceptron', 'Activation', 'Optimizer', 'Benchmark', 'Dataset', 'Parameter',
  ],
  varsity: 16,
  jv: 20,
  divers: 2,
  individualsPerEvent: 3,
  relaysPerEvent: 3,
  lanes: [3, 5, 1],
  firstId: 101,
};

const OVERFIT: TeamPlan = {
  info: { code: 'OVFT', name: 'Overfit Academy', shortName: 'Overfit', lsc: 'IA' },
  lastNames: [
    'Variance', 'Outlier', 'Median', 'Quantile', 'Residual', 'Sample', 'Noise', 'Regression', 'Covariance', 'Histogram',
    'Percentile', 'Bootstrap', 'Holdout', 'Baseline', 'Cluster', 'Entropy', 'Kurtosis', 'Skew', 'Prior', 'Posterior',
    'Margin', 'Interval', 'Estimate', 'Moment', 'Mode', 'Range',
  ],
  varsity: 12,
  jv: 12,
  divers: 1,
  individualsPerEvent: 2,
  relaysPerEvent: 2,
  lanes: [4, 2, 6],
  firstId: 301,
};

const gradeFor = (r: Rng, division: Division) =>
  division === 'VR' ? r.pick([10, 11, 11, 12, 12, 12]) : r.pick([9, 9, 9, 10, 10, 11]);

function roster(plan: TeamPlan, r: Rng): Athlete[] {
  const firsts = r.shuffle(FIRST_NAMES);
  const groups: [Division, boolean, number][] = [
    ['VR', false, plan.varsity],
    ['VR', true, plan.divers],
    ['JV', false, plan.jv],
    ['JV', true, plan.divers],
  ];
  const out: Athlete[] = [];
  for (const [division, diver, count] of groups) {
    for (let i = 0; i < count; i++) {
      const n = out.length;
      const knack = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, distance: 0 } as Athlete['knack'];
      for (const k of Object.keys(knack) as (keyof typeof knack)[]) knack[k] = 0.025 * r.normal();
      knack[r.pick(['A', 'B', 'C', 'D'] as const)] -= 0.035;
      out.push({
        swimmer: {
          id: plan.firstId + n,
          gender: 'F',
          lastName: plan.lastNames[n]!,
          firstName: firsts[n % firsts.length]!,
          grade: gradeFor(r, division),
        },
        division,
        diver,
        ability: division === 'VR' ? 0.5 * r.next() : 0.45 + 0.55 * r.next(),
        knack,
      });
    }
  }
  return out;
}

/** Relay leg times: a flat start on the first leg, a relay exchange after. */
function relayLegs(e: MeetEvent, legs: Athlete[]): number {
  if (e.stroke === 'E') {
    const [back, breast, fly, free] = legs as [Athlete, Athlete, Athlete, Athlete];
    return (
      timeFor(back, { distance: 100, stroke: 'B' }) * 0.48 +
      timeFor(breast, { distance: 100, stroke: 'C' }) * 0.47 +
      timeFor(fly, { distance: 100, stroke: 'D' }) * 0.46 +
      timeFor(free, { distance: 50, stroke: 'A' }) * 0.97
    );
  }
  const leg = { distance: e.distance / 4, stroke: 'A' as const };
  return legs.reduce((sum, a, i) => sum + timeFor(a, leg) * (i === 0 ? 1 : 0.975), 0);
}

/** Pick four for a relay from who's left; undefined if fewer than four are. */
function chooseRelay(e: MeetEvent, avail: Athlete[]): Athlete[] | undefined {
  if (avail.length < 4) return undefined;
  if (e.stroke === 'E') {
    const left = [...avail];
    const take = (stroke: Stroke, distance: number) => {
      left.sort((a, b) => timeFor(a, { distance, stroke }) - timeFor(b, { distance, stroke }));
      return left.shift()!;
    };
    // Scarcest strokes first, then fill in back and free.
    const breast = take('C', 100);
    const fly = take('D', 100);
    const back = take('B', 100);
    const free = take('A', 50);
    return [back, breast, fly, free];
  }
  const leg = { distance: e.distance / 4, stroke: 'A' as const };
  const [a, b, c, d] = [...avail].sort((x, y) => timeFor(x, leg) - timeFor(y, leg)) as [Athlete, Athlete, Athlete, Athlete];
  // Second-fastest leads off, fastest anchors.
  return [b, d, c, a];
}

interface TeamLineup {
  plan: TeamPlan;
  athletes: Athlete[];
  entries: Entry[];
  relays: Relay[];
}

function buildLineup(plan: TeamPlan, athletes: Athlete[]): TeamLineup {
  const entries: Entry[] = [];
  const relays: Relay[] = [];
  const individual = new Map<number, number>();
  const total = new Map<number, number>();
  const count = (m: Map<number, number>, id: number) => m.get(id) ?? 0;
  const add = (a: Athlete) => {
    total.set(a.swimmer.id, count(total, a.swimmer.id) + 1);
  };
  const enter = (a: Athlete, event: MeetEvent, exhibition = false) => {
    entries.push({ swimmerId: a.swimmer.id, event, seedTime: event.stroke === 'F' ? 0 : round2(timeFor(a, event)), exhibition });
    individual.set(a.swimmer.id, count(individual, a.swimmer.id) + 1);
    add(a);
  };
  const free = (a: Athlete) => count(individual, a.swimmer.id) < 2 && count(total, a.swimmer.id) < 4;
  const fastest = (event: MeetEvent) => (a: Athlete, b: Athlete) => timeFor(a, event) - timeFor(b, event);

  for (const division of ['JV', 'VR'] as const) {
    const swimmers = athletes.filter((a) => a.division === division && !a.diver);
    const program = IOWA_GIRLS_DUAL.filter((p) => p.event.division === division);

    // Relays first, as coaches plan them: two per swimmer, a third only to fill a relay.
    const relayCount = new Map<number, number>();
    for (const { event } of program.filter((p) => p.relay)) {
      const used = new Set<number>();
      for (const letter of 'ABCDEF'.slice(0, plan.relaysPerEvent)) {
        const open = (cap: number) =>
          swimmers.filter((a) => count(relayCount, a.swimmer.id) < cap && count(total, a.swimmer.id) < 4 && !used.has(a.swimmer.id));
        const legs = chooseRelay(event, open(2)) ?? chooseRelay(event, open(3));
        if (!legs) break;
        for (const a of legs) {
          used.add(a.swimmer.id);
          relayCount.set(a.swimmer.id, count(relayCount, a.swimmer.id) + 1);
          add(a);
        }
        relays.push({ letter, event, legs: legs.map((a) => a.swimmer.id), seedTime: round2(relayLegs(event, legs)) });
      }
    }

    for (const { event } of program.filter((p) => !p.relay)) {
      if (event.stroke === 'F') {
        for (const a of athletes.filter((a) => a.division === division && a.diver)) enter(a, event);
        continue;
      }
      for (const a of swimmers.filter(free).sort(fastest(event)).slice(0, plan.individualsPerEvent)) enter(a, event);
    }

    // Everyone left over swims exhibition in the sprints, the way JV squads do.
    const sprints = program.filter((p) => !p.relay && (key(p.event) === '50A' || key(p.event) === '100A'));
    for (const { event } of sprints) {
      const already = new Set(entries.filter((e) => e.event === event).map((e) => e.swimmerId));
      for (const a of swimmers.filter((a) => free(a) && !already.has(a.swimmer.id) && count(total, a.swimmer.id) < 2)) enter(a, event, true);
    }
    for (const a of swimmers.filter((a) => count(total, a.swimmer.id) === 0)) enter(a, sprints[0]!.event, true);
  }
  return { plan, athletes, entries, relays };
}

/** Exhibition heats first, slowest first; the scoring heat last. Each team keeps to its own lanes. */
function seedHeats(teams: TeamLineup[]) {
  for (const { event } of IOWA_GIRLS_DUAL) {
    const per = teams.map((t) => ({
      t,
      swims: [...t.entries.filter((e) => e.event === event), ...t.relays.filter((r) => r.event === event)],
    }));
    const width = (t: TeamLineup) => t.plan.lanes.length;
    const exhibitionHeats = Math.max(0, ...per.map(({ t, swims }) => Math.ceil(swims.filter((s) => s.exhibition).length / width(t))));
    for (const { t, swims } of per) {
      const bySeed = (a: Entry | Relay, b: Entry | Relay) => (a.seedTime ?? 0) - (b.seedTime ?? 0);
      const exhibition = swims.filter((s) => s.exhibition).sort((a, b) => bySeed(b, a));
      for (let h = 0; h * width(t) < exhibition.length; h++) {
        const heat = exhibition.slice(h * width(t), (h + 1) * width(t)).sort(bySeed);
        heat.forEach((s, i) => Object.assign(s, { heat: h + 1, lane: t.plan.lanes[i] }));
      }
      const scoring = swims.filter((s) => !s.exhibition);
      if (scoring.length > width(t)) throw new Error(`${t.plan.info.code} has ${scoring.length} scoring swims in event ${event.number}`);
      if (event.stroke !== 'F') scoring.sort(bySeed);
      scoring.forEach((s, i) => Object.assign(s, { heat: exhibitionHeats + 1, lane: t.plan.lanes[i] }));
    }
  }
}

/** Cumulative 50s: out a little faster, then even, ending on the final time. */
function splitsFor(r: Rng, distance: number, time: number): Split[] {
  const n = distance / 50;
  if (n < 2) return [];
  const weights = Array.from({ length: n }, (_, i) => (i === 0 ? 0.93 : 1 + 0.01 * i) + 0.01 * r.normal());
  const total = weights.reduce((a, b) => a + b, 0);
  let sum = 0;
  return weights.map((w, i) => {
    sum += w;
    return { number: (i + 1) * 2, time: i === n - 1 ? time : round2((time * sum) / total) };
  });
}

const INDIVIDUAL_POINTS = [6, 4, 3, 2, 1];
const RELAY_POINTS = [8, 4, 2];
/** Each team's two fastest relays in an event score. */
const SCORING_RELAYS = 2;

function swimTheMeet(r: Rng, teams: TeamLineup[]) {
  const owner = new Map<Entry | Relay, TeamLineup>();
  for (const t of teams) for (const x of [...t.entries, ...t.relays]) owner.set(x, t);

  for (const p of IOWA_GIRLS_DUAL.filter((p) => p.event.stroke !== 'F')) {
    const swims = teams.flatMap((t) => [...t.entries, ...t.relays]).filter((x) => x.event === p.event);
    for (const x of swims) {
      const time = round2(x.seedTime! * (1 - 0.003 + 0.012 * r.normal()));
      x.result = { time, course: 'Y', buttonTimes: [round2(time - 0.06 + 0.26 * r.next())], splits: splitsFor(r, p.event.distance, time) };
    }
    const scoring = swims.filter((x) => !x.exhibition).sort((a, b) => a.result!.time - b.result!.time);
    const scored = new Map<TeamLineup, number>();
    let award = 0;
    scoring.forEach((x, i) => {
      const t = owner.get(x)!;
      const counts = !p.relay || (scored.get(t) ?? 0) < SCORING_RELAYS;
      scored.set(t, (scored.get(t) ?? 0) + 1);
      const table = p.relay ? RELAY_POINTS : INDIVIDUAL_POINTS;
      const points = counts ? (table[award] ?? 0) : 0;
      if (counts) award++;
      Object.assign(x.result!, { place: i + 1, heatPlace: i + 1, points });
    });
    for (const x of swims.filter((x) => x.exhibition)) Object.assign(x.result!, { place: 0, heatPlace: 0, points: 0 });
  }
}

export interface MockDualMeet {
  meet: MeetInfo;
  program: ProgramEvent[];
  /** Host first. Each is what that team's coach would export from Meet Manager. */
  lineups: Lineup[];
  /** The meet after it's swum, as Meet Manager exports results. Diving is left out: we have no sample of a diving result. */
  results: Hy3File;
  scores: { code: string; points: number }[];
}

export function mockDualMeet(seed = 2026): MockDualMeet {
  const r = rng(seed);
  const meet: MeetInfo = {
    name: 'Hallucination vs Overfit',
    facility: 'Hallucination Natatorium',
    startDate: '2026-10-13',
    endDate: '2026-10-13',
    course: 'Y',
  };
  const teams = [HALLUCINATION, OVERFIT].map((plan) => buildLineup(plan, roster(plan, r)));
  seedHeats(teams);

  const header = (date: string, time: string): Partial<FileHeader> => ({ date, time, licensee: HALLUCINATION.info.name });
  const lineups: Lineup[] = teams.map((t, i) => ({
    header: { ...header('10122026', i === 0 ? '7:42 PM' : '9:05 PM'), licensee: t.plan.info.name },
    meet,
    team: t.plan.info,
    swimmers: t.athletes.map((a) => a.swimmer),
    entries: t.entries.map((e) => ({ ...e })),
    relays: t.relays.map((x) => ({ ...x, legs: [...x.legs] })),
  }));

  swimTheMeet(r, teams);
  const swum = teams.map((t) => {
    const entries = t.entries.filter((e) => e.event.stroke !== 'F');
    const inMeet = new Set([...entries.map((e) => e.swimmerId), ...t.relays.flatMap((x) => x.legs)]);
    return { ...t.plan.info, swimmers: t.athletes.map((a) => a.swimmer).filter((s) => inMeet.has(s.id)), entries, relays: t.relays };
  });
  const results: Hy3File = {
    header: { fileType: '07', description: 'Results From MM to TM', vendor: 'Hy-Tek, Ltd', software: 'SwimSync 0.1', ...header('10132026', '9:30 PM') } as FileHeader,
    meet,
    teams: swum,
  };
  const scores = swum.map((t) => ({ code: t.code, points: [...t.entries, ...t.relays].reduce((n, x) => n + (x.result?.points ?? 0), 0) }));
  return { meet, program: IOWA_GIRLS_DUAL, lineups, results, scores };
}
