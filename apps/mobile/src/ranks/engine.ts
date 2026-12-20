/**
 * Ranks per health marker. Each marker has a ladder of five ranks, drawn as
 * the tree-of-life badges: Seed, Sprout, Sapling, Tree and Deep roots. The
 * quiz answers place you on the ladder, and the check-ins move you up.
 *
 * Rules, on purpose:
 * - Steps follow the cutpoints the model already uses (the lever targets and
 *   level bounds in the evidence bundle). Where a ladder needs a halfway step
 *   with no cutpoint (fruit and veg, smoke-free days), the step changes no
 *   risk on its own, and the years shown for it come from the model, so they
 *   can be zero.
 * - Moving up takes proof, not points: the next step met on most days of the
 *   last two weeks, or most of the last few weeks for weekly markers.
 * - The quiz can place you as high as Tree, never Deep roots: that rank is
 *   only earned by holding the top step for about four weeks.
 * - Ranks are kept once earned. A bad week only lowers the progress toward
 *   the next rank, because proof is counted over a rolling window.
 * - Ranks are private: nothing here feeds the league.
 *
 * Everything is worked out again from the check-ins, the weekly check-ins
 * and the quiz answers, so a restored backup gives the same ranks.
 */
import type { Answers } from '../quiz/definition';
import { MET_ML, relativeMets } from '../quiz/fitness';
import { GRAMS_PER_DRINK, IPAQ } from '../quiz/profile';
import { dietVariety, taskGaps } from '../quiz/variety';
import type { DietGap } from '../quiz/variety';
import { addDays, daysBetween, startValue } from '../tracking/habits';
import type { CheckIn, Habit, HabitId } from '../tracking/habits';

export type MarkerId = 'sleep' | 'movement' | 'fitness' | 'diet' | 'alcohol' | 'smoking';
export const MARKERS: MarkerId[] = ['sleep', 'movement', 'fitness', 'diet', 'alcohol', 'smoking'];

/** Seed, Sprout, Sapling, Tree, Deep roots. */
export const RANK_COUNT = 5;
/** The highest rank a step on the ladder reaches; the rank above it is held over time. */
export const TOP_STEP = 3;
export const ROOTED = 4;
export const RANK_IDS = ['seed', 'sprout', 'sapling', 'tree', 'roots'] as const;
export type RankId = (typeof RANK_IDS)[number];

/** Days in the window for proof of a daily step, and days on the step needed. */
export const PROOF_WINDOW = 14;
export const PROOF_DAYS = 10;
/** The same for Deep roots: the top step held on most days of four weeks. */
export const ROOT_WINDOW = 28;
export const ROOT_DAYS = 20;
/** Weeks in the window for proof of a weekly step, and weeks on the step needed. */
export const PROOF_WEEKS_WINDOW = 3;
export const PROOF_WEEKS = 2;
export const ROOT_WEEKS_WINDOW = 5;
export const ROOT_WEEKS = 4;
/** Two VO2max readings this far apart, both on the step, prove a fitness step. */
export const READING_GAP = 14;
/** Readings further apart than this do not count as one proof. */
export const READING_SPAN = 120;
/** Daily check-ins in a week that stand in for a weekly check-in. */
export const DAILY_FOR_WEEK = 5;
/** Smoke-free days in a row for Deep roots: the model then counts you as a former smoker. */
export const SMOKE_FREE_ROOT = 30;

/** Sleep: the evidence bundle's lever target is 7 hours (Yin 2017), and each hour away is one step down. */
export const SLEEP_BEST = 7;
/**
 * Movement, in moderate minutes a day: 5 is a first step inside the lowest
 * active band (6 MET-minutes a week and up, Arem 2015), then the WHO 150
 * minutes a week, then the 900 MET-minute bound where the next risk band starts.
 */
export const MOVE_STEPS = [5, 150 / 7, 900 / (IPAQ.moderate * 7)] as const;
/** Fitness, in METs from the average for your age and sex: the bundle's level bounds. */
export const FITNESS_STEPS = [-1.5, -0.5, 0.5] as const;
/** Fruit and veg portions a day: 1 starts the 1 to 4 level, 3 is a halfway step, 5 is the target. */
export const DIET_STEPS = [1, 3, 5] as const;
/** Alcohol, grams a day, the bundle's level bounds (Zhao 2023): under 65, under 45, under 25. */
export const ALCOHOL_STEPS_G = [65, 45, 25] as const;
/** Smoke-free days in a week: 1 and 4 are halfway steps, 7 is a full week. */
export const SMOKE_STEPS = [1, 4, 7] as const;

export type Cadence = 'daily' | 'weekly' | 'reading';

export interface MarkerDef {
  id: MarkerId;
  cadence: Cadence;
  /** The daily habit behind it, for daily and reading markers. */
  habit?: HabitId;
}

export const MARKER_DEFS: Record<MarkerId, MarkerDef> = {
  sleep: { id: 'sleep', cadence: 'daily', habit: 'sleep' },
  movement: { id: 'movement', cadence: 'daily', habit: 'activity' },
  fitness: { id: 'fitness', cadence: 'reading', habit: 'fitness' },
  diet: { id: 'diet', cadence: 'daily', habit: 'fruitVeg' },
  alcohol: { id: 'alcohol', cadence: 'weekly' },
  smoking: { id: 'smoking', cadence: 'weekly' },
};

/** A weekly check-in for substances, keyed by the Monday of its week. */
export interface WeekEntry {
  week: string;
  drinks?: number;
  smokeFreeDays?: number;
  /** The local day it was saved. */
  day: string;
}

/** A rank task ticked off, once per task. */
export interface TaskTick {
  id: string;
  day: string;
  /** The proof photo, for photo tasks: a file on the phone, or a small image on the web. */
  photo?: string;
  /** When it was finished, to sort the library. */
  at?: string;
}

/** The markers that apply to these answers, in display order. */
export function markersFor(a: Answers, habits: Habit[]): MarkerId[] {
  const has = (id: HabitId) => habits.some((h) => h.id === id);
  const out: MarkerId[] = [];
  if (has('sleep')) out.push('sleep');
  if (has('activity')) out.push('movement');
  if (has('fitness')) out.push('fitness');
  if (has('fruitVeg')) out.push('diet');
  if (a.alcohol === 'current') out.push('alcohol');
  if (a.smoking === 'current') out.push('smoking');
  return out;
}

/** Which step (0 to 3) a value reaches. */
export function stepOf(marker: MarkerId, value: number, a?: Answers): number {
  const count = (ok: (i: number) => boolean) => [0, 1, 2].filter(ok).length;
  switch (marker) {
    case 'sleep':
      return Math.max(0, TOP_STEP - Math.abs(Math.round(value) - SLEEP_BEST));
    case 'movement':
      return count((i) => value >= (MOVE_STEPS[i] as number) - 1e-9);
    case 'fitness': {
      if (!a || typeof a.age !== 'number' || (a.sex !== 'female' && a.sex !== 'male')) return 0;
      const mets = relativeMets(value, a.age, a.sex);
      return count((i) => mets >= (FITNESS_STEPS[i] as number));
    }
    case 'diet':
      return count((i) => value >= (DIET_STEPS[i] as number));
    case 'alcohol': {
      const grams = (value * GRAMS_PER_DRINK) / 7;
      return count((i) => grams < (ALCOHOL_STEPS_G[i] as number));
    }
    case 'smoking':
      return count((i) => value >= (SMOKE_STEPS[i] as number));
  }
}

/** The rank the quiz answers place you at, never above Tree. */
export function quizRank(marker: MarkerId, a: Answers): number {
  switch (marker) {
    case 'sleep':
      return typeof a.sleepHours === 'number' ? stepOf('sleep', a.sleepHours) : 0;
    case 'movement':
      return stepOf('movement', startValue('activity', a));
    case 'fitness':
      return typeof a.vo2max === 'number' ? stepOf('fitness', a.vo2max, a) : 0;
    case 'diet':
      // "1 to 4" could be 1, so it only reaches the first step.
      return a.fruitVeg === '>=5' ? 3 : a.fruitVeg === '1-4' ? 1 : 0;
    case 'alcohol':
      return typeof a.drinksPerWeek === 'number' ? stepOf('alcohol', a.drinksPerWeek) : 0;
    case 'smoking':
      return 0;
  }
}

/** Monday of the week a day falls in. */
export function mondayOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const dow = new Date(y as number, (m as number) - 1, d as number, 12).getDay();
  return addDays(day, -((dow + 6) % 7));
}

/**
 * A week's value for a weekly marker: the weekly check-in, or else the daily
 * check-ins when at least DAILY_FOR_WEEK days of that week were logged.
 */
export function weekValue(marker: 'alcohol' | 'smoking', week: string, entries: WeekEntry[], checkIns: CheckIn[]): number | null {
  const entry = entries.find((e) => e.week === week);
  if (marker === 'alcohol' && entry && typeof entry.drinks === 'number') return entry.drinks;
  if (marker === 'smoking' && entry && typeof entry.smokeFreeDays === 'number') return entry.smokeFreeDays;
  const end = addDays(week, 6);
  const habit: HabitId = marker === 'alcohol' ? 'alcohol' : 'smokeFree';
  const days = checkIns.filter((c) => c.habit === habit && c.day >= week && c.day <= end);
  if (days.length < DAILY_FOR_WEEK) return null;
  const sum = days.reduce((s, c) => s + c.value, 0);
  // Drinks are scaled up to seven days; smoke-free days are counted as logged.
  return marker === 'alcohol' ? Math.round((sum * 7) / days.length) : sum;
}

/** What the next rank needs and how far along you are. */
export interface Progress {
  /** Days, weeks or readings on the step so far. */
  have: number;
  need: number;
  /** In what the window counts. */
  unit: 'days' | 'weeks' | 'readings' | 'streak';
  /** The window in the same unit, for the text. */
  window: number;
}

export interface RankUp {
  rank: number;
  day: string;
}

export interface MarkerRank {
  marker: MarkerId;
  rank: number;
  /** Where the quiz placed you. */
  fromQuiz: number;
  /** Ranks earned with check-ins, in order. */
  ups: RankUp[];
  /** Progress toward rank + 1, or null at the top. */
  next: Progress | null;
  /** The latest value: the mean of the last week of check-ins, the last reading or the last week. */
  latest: number | null;
}

export interface RanksInput {
  answers: Answers;
  markers: MarkerId[];
  checkIns: CheckIn[];
  weeks: WeekEntry[];
  /** Days before this are not counted; null counts every check-in. */
  start: string | null;
  today: string;
}

function dailySteps(marker: MarkerId, checkIns: CheckIn[], habit: HabitId, a: Answers): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of checkIns) if (c.habit === habit) out.set(c.day, stepOf(marker, c.value, a));
  return out;
}

/** Days in the window ending on `day` with the step at least `k`. */
function daysOn(steps: Map<string, number>, day: string, window: number, k: number): number {
  let n = 0;
  for (let i = 0; i < window; i++) if ((steps.get(addDays(day, -i)) ?? -1) >= k) n++;
  return n;
}

function rankDaily(marker: MarkerId, input: RanksInput, from: string): MarkerRank {
  const { answers: a, checkIns, today } = input;
  const def = MARKER_DEFS[marker];
  const steps = dailySteps(marker, checkIns, def.habit as HabitId, a);
  const fromQuiz = quizRank(marker, a);
  let rank = fromQuiz;
  const ups: RankUp[] = [];
  const first = [...steps.keys()].filter((d) => d >= from && d <= today).sort()[0];
  if (first) {
    for (let day = first; day <= today; day = addDays(day, 1)) {
      // Climb as far as the proof on this day reaches.
      while (rank < ROOTED) {
        const k = rank + 1;
        const ok = k === ROOTED ? daysOn(steps, day, ROOT_WINDOW, TOP_STEP) >= ROOT_DAYS : daysOn(steps, day, PROOF_WINDOW, k) >= PROOF_DAYS;
        if (!ok) break;
        rank = k;
        ups.push({ rank, day });
      }
    }
  }
  const next: Progress | null =
    rank >= ROOTED
      ? null
      : rank + 1 === ROOTED
        ? { have: daysOn(steps, today, ROOT_WINDOW, TOP_STEP), need: ROOT_DAYS, unit: 'days', window: ROOT_WINDOW }
        : { have: daysOn(steps, today, PROOF_WINDOW, rank + 1), need: PROOF_DAYS, unit: 'days', window: PROOF_WINDOW };
  const recent = checkIns.filter((c) => c.habit === def.habit && c.day > addDays(today, -7) && c.day <= today);
  const latest = recent.length ? recent.reduce((s, c) => s + c.value, 0) / recent.length : null;
  return { marker, rank, fromQuiz, ups, next, latest };
}

function rankReading(input: RanksInput, from: string): MarkerRank {
  const { answers: a, checkIns, today } = input;
  const readings = checkIns.filter((c) => c.habit === 'fitness' && c.day >= from && c.day <= today).sort((x, y) => x.day.localeCompare(y.day));
  const fromQuiz = quizRank('fitness', a);
  let rank = fromQuiz;
  const ups: RankUp[] = [];
  // A step is proven by two readings on it at least READING_GAP days apart.
  const proven = (k: number, upTo: number, gap: number) => {
    const b = readings[upTo] as CheckIn;
    if (stepOf('fitness', b.value, a) < k) return false;
    return readings.slice(0, upTo).some((r) => {
      const d = daysBetween(r.day, b.day);
      return d >= gap && d <= READING_SPAN && stepOf('fitness', r.value, a) >= k;
    });
  };
  readings.forEach((r, i) => {
    while (rank < ROOTED) {
      const k = rank + 1;
      const ok = k === ROOTED ? proven(TOP_STEP, i, ROOT_WINDOW) : proven(k, i, READING_GAP);
      if (!ok) break;
      rank = k;
      ups.push({ rank, day: r.day });
    }
  });
  const target = rank + 1 === ROOTED ? TOP_STEP : rank + 1;
  const onStep = readings.filter((r) => r.day > addDays(today, -READING_SPAN) && stepOf('fitness', r.value, a) >= target).length;
  const next: Progress | null = rank >= ROOTED ? null : { have: Math.min(1, onStep), need: 2, unit: 'readings', window: READING_SPAN };
  const last = readings[readings.length - 1];
  return { marker: 'fitness', rank, fromQuiz, ups, next, latest: last ? last.value : null };
}

/** Smoke-free days in a row up to a day, from the daily check-ins. */
function smokeRun(checkIns: CheckIn[], day: string): number {
  const byDay = new Map(checkIns.filter((c) => c.habit === 'smokeFree').map((c) => [c.day, c.value]));
  let n = 0;
  let d = byDay.has(day) ? day : addDays(day, -1);
  while (byDay.get(d) === 1) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

function rankWeekly(marker: 'alcohol' | 'smoking', input: RanksInput, from: string): MarkerRank {
  const { answers: a, checkIns, weeks, today } = input;
  const fromQuiz = quizRank(marker, a);
  let rank = fromQuiz;
  const ups: RankUp[] = [];
  const stepCache = new Map<string, number>();
  const stepIn = (week: string) => {
    if (!stepCache.has(week)) {
      const v = weekValue(marker, week, weeks, checkIns);
      stepCache.set(week, v === null ? -1 : stepOf(marker, v, a));
    }
    return stepCache.get(week) as number;
  };
  const weeksOn = (week: string, window: number, k: number) => {
    let n = 0;
    for (let i = 0; i < window; i++) if (stepIn(addDays(week, -7 * i)) >= k) n++;
    return n;
  };
  // Five full weeks in a row, or thirty logged days, both count as thirty smoke-free days.
  const smokeRooted = (week: string, day: string) => weeksOn(week, ROOT_WEEKS_WINDOW, TOP_STEP) >= ROOT_WEEKS_WINDOW || smokeRun(checkIns, day) >= SMOKE_FREE_ROOT;
  const rooted = (week: string, day: string) => (marker === 'smoking' ? smokeRooted(week, day) : weeksOn(week, ROOT_WEEKS_WINDOW, TOP_STEP) >= ROOT_WEEKS);
  const thisWeek = mondayOf(today);
  const firstWeek = mondayOf(from);
  const relevant = new Set<string>();
  for (const e of weeks) if (e.week >= firstWeek && e.week <= thisWeek) relevant.add(e.week);
  for (const c of checkIns) if ((c.habit === 'alcohol' || c.habit === 'smokeFree') && c.day >= from && c.day <= today) relevant.add(mondayOf(c.day));
  // A rank earned in a week dates from the last data in that week, so it does not move as days pass.
  const lastData = (week: string) => {
    const end = addDays(week, 6);
    const days = [
      ...weeks.filter((e) => e.week === week).map((e) => e.day),
      ...checkIns.filter((c) => (c.habit === 'alcohol' || c.habit === 'smokeFree') && c.day >= week && c.day <= end).map((c) => c.day),
    ].filter((d) => d <= today);
    return days.sort().pop() ?? (end < today ? end : today);
  };
  for (const week of [...relevant].sort()) {
    const end = lastData(week);
    while (rank < ROOTED) {
      const k = rank + 1;
      const ok = k === ROOTED ? rooted(week, end) : weeksOn(week, PROOF_WEEKS_WINDOW, k) >= PROOF_WEEKS;
      if (!ok) break;
      rank = k;
      ups.push({ rank, day: end });
    }
  }
  let next: Progress | null = null;
  if (rank < ROOTED) {
    if (rank + 1 === ROOTED && marker === 'smoking') next = { have: Math.min(SMOKE_FREE_ROOT, smokeRun(checkIns, today)), need: SMOKE_FREE_ROOT, unit: 'streak', window: SMOKE_FREE_ROOT };
    else if (rank + 1 === ROOTED) next = { have: weeksOn(thisWeek, ROOT_WEEKS_WINDOW, TOP_STEP), need: ROOT_WEEKS, unit: 'weeks', window: ROOT_WEEKS_WINDOW };
    else next = { have: weeksOn(thisWeek, PROOF_WEEKS_WINDOW, rank + 1), need: PROOF_WEEKS, unit: 'weeks', window: PROOF_WEEKS_WINDOW };
  }
  const latest = weekValue(marker, thisWeek, weeks, checkIns) ?? weekValue(marker, addDays(thisWeek, -7), weeks, checkIns);
  return { marker, rank, fromQuiz, ups, next, latest };
}

/** The rank of every marker that applies. */
export function computeRanks(input: RanksInput): MarkerRank[] {
  const from = input.start ?? '0000-01-01';
  return input.markers.map((m) => {
    const def = MARKER_DEFS[m];
    if (def.cadence === 'daily') return rankDaily(m, input, from);
    if (def.cadence === 'reading') return rankReading(input, from);
    return rankWeekly(m as 'alcohol' | 'smoking', input, from);
  });
}

/** Points for each rank earned with check-ins, and for each task ticked off. */
export const RANK_XP = { rankUp: 100, task: 15 } as const;

/** Bonus points per day from rank-ups and ticked tasks, for the retention engine. */
export function rankBonus(ranks: MarkerRank[], ticks: TaskTick[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of ranks) for (const u of r.ups) out[u.day] = (out[u.day] ?? 0) + RANK_XP.rankUp;
  for (const t of ticks) out[t.day] = (out[t.day] ?? 0) + RANK_XP.task;
  return out;
}

/** Tasks per marker and rank: the rank's own tasks, named marker.rank.n. */
export const TASKS_PER_RANK = 2;
export function taskIds(marker: MarkerId, rank: number): string[] {
  return Array.from({ length: TASKS_PER_RANK }, (_, i) => `${marker}.${rank}.${i + 1}`);
}

/** The prefix of a diet variety task, which stands beside the ranks: diet.v.legumes and so on. */
export const VARIETY_PREFIX = 'diet.v.';

/** The variety tasks for the groups your diet misses, from the quiz answers. */
export function varietyTaskIds(a: Answers): string[] {
  return taskGaps(dietVariety(a)).map((g) => `${VARIETY_PREFIX}${g}`);
}

/** The tasks shown for a marker at a rank: its own, and for diet the variety tasks. */
export function tasksFor(marker: MarkerId, rank: number, a: Answers): string[] {
  return [...taskIds(marker, rank), ...(marker === 'diet' ? varietyTaskIds(a) : [])];
}

/** The groups that finished variety tasks have proven, so the variety check counts them. */
export function provenGroups(ticks: TaskTick[]): DietGap[] {
  return ticks.filter((x) => x.id.startsWith(VARIETY_PREFIX)).map((x) => x.id.slice(VARIETY_PREFIX.length) as DietGap);
}

/** The value a step starts at, for the challenge text and the years worked out for it. */
export function stepValue(marker: MarkerId, step: number, a: Answers): number | null {
  if (step < 1 || step > TOP_STEP) return null;
  const i = step - 1;
  switch (marker) {
    case 'sleep': {
      // Toward 7 hours from the side you are on.
      const h = typeof a.sleepHours === 'number' ? a.sleepHours : SLEEP_BEST;
      const off = TOP_STEP - step;
      return Math.round(h) > SLEEP_BEST ? SLEEP_BEST + off : SLEEP_BEST - off;
    }
    case 'movement':
      return Math.ceil(MOVE_STEPS[i] as number);
    case 'fitness': {
      if (typeof a.age !== 'number' || (a.sex !== 'female' && a.sex !== 'male') || typeof a.vo2max !== 'number') return null;
      // The VO2max at the step's bound for your age and sex, rounded up.
      const norm = a.vo2max - relativeMets(a.vo2max, a.age, a.sex) * MET_ML;
      return Math.ceil(norm + (FITNESS_STEPS[i] as number) * MET_ML);
    }
    case 'diet':
      return DIET_STEPS[i] as number;
    case 'alcohol':
      // Most whole drinks a week that stay under the bound.
      return Math.ceil(((ALCOHOL_STEPS_G[i] as number) * 7) / GRAMS_PER_DRINK) - 1;
    case 'smoking':
      return SMOKE_STEPS[i] as number;
  }
}
