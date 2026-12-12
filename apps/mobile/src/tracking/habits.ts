/**
 * Daily check-ins and how they feed the model. Each habit maps to one model
 * factor. A rolling 30 day average of the check-ins replaces the quiz answer
 * once there are enough of them, so one bad night does not swing the number.
 */
import type { Factor, FactorInput } from '@vitalic/engine';
import { levelForValue } from '@vitalic/engine';
import type { Answers } from '../quiz/definition';
import { MET_ML, VO2_MAX, VO2_MIN } from '../quiz/fitness';
import { alcoholLevel, bmiOf, fitnessInput, fitnessSourceOf, GRAMS_PER_DRINK, IPAQ, metMinutesOf } from '../quiz/profile';

export type HabitId = 'sleep' | 'activity' | 'fruitVeg' | 'alcohol' | 'smokeFree' | 'weight' | 'fitness';

export interface CheckIn {
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  habit: HabitId;
  value: number;
  /** ISO time the check-in was saved. */
  at: string;
}

/** Days in the rolling window. */
export const WINDOW_DAYS = 30;
/** Check-ins needed in the window before they replace the quiz answer. */
export const MIN_DAYS = 7;
/** Smoke-free days in a row before the model treats you as a former smoker. */
export const SMOKE_FREE_DAYS = 30;
/** WHO guideline used by the activity lever: 150 minutes a week. */
export const WEEKLY_ACTIVE_MINUTES = 150;

export interface Habit {
  id: HabitId;
  /** The model factor the habit feeds. */
  factor: string;
  chapter: 'sleep' | 'movement' | 'fitness' | 'food' | 'substances' | 'you';
  /** Daily habits count toward today's ring and the streak; weight is logged when you like. */
  daily: boolean;
  kind: 'amount' | 'yesNo';
  min: number;
  max: number;
  step: number;
}

export const HABITS: Habit[] = [
  { id: 'sleep', factor: 'sleepDuration', chapter: 'sleep', daily: true, kind: 'amount', min: 3, max: 12, step: 0.5 },
  { id: 'activity', factor: 'physicalActivity', chapter: 'movement', daily: true, kind: 'amount', min: 0, max: 300, step: 5 },
  { id: 'fruitVeg', factor: 'fruitVeg', chapter: 'food', daily: true, kind: 'amount', min: 0, max: 15, step: 1 },
  { id: 'alcohol', factor: 'alcohol', chapter: 'substances', daily: true, kind: 'amount', min: 0, max: 20, step: 1 },
  { id: 'smokeFree', factor: 'smoking', chapter: 'substances', daily: true, kind: 'yesNo', min: 0, max: 1, step: 1 },
  { id: 'weight', factor: 'bmi', chapter: 'you', daily: false, kind: 'amount', min: 30, max: 250, step: 0.5 },
  // VO2max from a watch or test, logged when it changes. With it, exercise counts through fitness.
  { id: 'fitness', factor: 'fitness', chapter: 'fitness', daily: false, kind: 'amount', min: VO2_MIN, max: VO2_MAX, step: 1 },
];

export function habit(id: HabitId): Habit {
  return HABITS.find((h) => h.id === id) as Habit;
}

/** The habits that apply to these answers. */
export function habitsFor(a: Answers): Habit[] {
  return HABITS.filter((h) => {
    switch (h.id) {
      case 'alcohol':
        return a.alcohol === 'current' || a.alcohol === 'unsure' || a.alcohol === undefined;
      case 'smokeFree':
        return a.smoking === 'current';
      case 'weight':
        return typeof a.height === 'number';
      // Once fitness is known, exercise minutes no longer change the estimate, so fitness replaces them.
      case 'activity':
        return fitnessSourceOf(a) === null;
      case 'fitness':
        return fitnessSourceOf(a) !== null;
      default:
        return true;
    }
  });
}

/** The value a check-in starts at before anything was logged: the quiz answer. */
export function startValue(id: HabitId, a: Answers): number {
  switch (id) {
    case 'sleep':
      return typeof a.sleepHours === 'number' ? a.sleepHours : 7;
    case 'activity': {
      const met = metMinutesOf(a);
      return met === null ? 0 : Math.round(met / IPAQ.moderate / 7 / 5) * 5;
    }
    case 'fruitVeg':
      return a.fruitVeg === '>=5' ? 5 : a.fruitVeg === '1-4' ? 3 : 0;
    case 'alcohol':
      return typeof a.drinksPerWeek === 'number' ? Math.round(a.drinksPerWeek / 7) : 0;
    case 'smokeFree':
      return 1;
    case 'weight':
      return typeof a.weight === 'number' ? a.weight : 70;
    case 'fitness':
      return typeof a.vo2max === 'number' ? a.vo2max : 40;
  }
}

/** Fruit and vegetable portions a day to the study's levels. */
export function fruitVegLevel(portions: number): string {
  if (portions < 0.5) return '0';
  if (portions < 4.5) return '1-4';
  return '>=5';
}

/**
 * Whether one day's check-in meets the habit's target. Targets come from the
 * lever targets in the evidence bundle; activity uses the weekly guideline
 * spread over seven days.
 */
export function meetsTarget(id: HabitId, value: number, factor: Factor | undefined, a: Answers): boolean {
  const target = factor?.leverTarget?.level;
  switch (id) {
    case 'sleep':
      return factor !== undefined && target !== undefined && levelForValue(factor, value) === target;
    case 'activity':
      return value >= WEEKLY_ACTIVE_MINUTES / 7;
    case 'fruitVeg':
      return fruitVegLevel(value) === (target ?? '>=5');
    case 'alcohol':
      // The lever target is under 25 g a day; 2 drinks of 10 g stay under it.
      return value * GRAMS_PER_DRINK < 25;
    case 'smokeFree':
      return value === 1;
    case 'weight': {
      const h = typeof a.height === 'number' ? a.height : null;
      if (!h || !factor || !target) return false;
      return levelForValue(factor, value / (h / 100) ** 2) === target;
    }
    case 'fitness':
      // The lever is 1 MET (3.5 ml/kg/min) above the quiz answer.
      return typeof a.vo2max === 'number' && value >= a.vo2max + MET_ML;
  }
}

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y as number, (m as number) - 1, d as number, 12);
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/** Days from a to b, counting calendar days. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000);
}

export interface HabitStatus {
  habit: HabitId;
  /** Check-ins in the window. */
  days: number;
  /** Mean of the window, or null without check-ins. */
  mean: number | null;
  /** True when the check-ins drive the model instead of the quiz answer. */
  counts: boolean;
  /** For smoke-free: days in a row without smoking. */
  streak?: number;
}

export interface Tracked {
  overrides: Record<string, FactorInput>;
  status: HabitStatus[];
}

/** Smoke-free days in a row, ending today or, if today is not logged yet, yesterday. */
export function smokeFreeStreak(byDay: Map<string, number>, today: string): number {
  let day = byDay.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (byDay.get(day) === 1) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/**
 * The model inputs that the check-ins replace. Only habits with enough
 * check-ins in the window are replaced; the rest keep the quiz answer.
 */
export function trackedInputs(a: Answers, checkIns: CheckIn[], today: string): Tracked {
  const from = addDays(today, -(WINDOW_DAYS - 1));
  const overrides: Record<string, FactorInput> = {};
  const status: HabitStatus[] = [];
  for (const h of habitsFor(a)) {
    const mine = checkIns.filter((c) => c.habit === h.id && c.day >= from && c.day <= today);
    const values = mine.map((c) => c.value);
    const mean = values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
    let counts = mean !== null && values.length >= MIN_DAYS;
    let streak: number | undefined;
    switch (h.id) {
      case 'sleep':
        if (counts) overrides.sleepDuration = { kind: 'measured', value: mean as number, sd: 0 };
        break;
      case 'activity':
        if (counts) overrides.physicalActivity = { kind: 'measured', value: (mean as number) * IPAQ.moderate * 7, sd: 0 };
        break;
      case 'fruitVeg':
        if (counts) overrides.fruitVeg = { kind: 'level', level: fruitVegLevel(mean as number) };
        break;
      case 'alcohol':
        if (counts) {
          // Never and former drinkers who log no drinks keep their quiz answer.
          const neverOrFormer = a.alcohol === 'never' || a.alcohol === 'former';
          if (neverOrFormer && mean === 0) counts = false;
          else overrides.alcohol = { kind: 'level', level: alcoholLevel((mean as number) * GRAMS_PER_DRINK) };
        }
        break;
      case 'smokeFree': {
        streak = smokeFreeStreak(new Map(checkIns.filter((c) => c.habit === 'smokeFree').map((c) => [c.day, c.value])), today);
        counts = streak >= SMOKE_FREE_DAYS;
        if (counts) overrides.smoking = { kind: 'former', level: 'never', formerLevel: 'current', yearsSince: streak / 365.25 };
        break;
      }
      case 'weight': {
        // Weight is not logged daily, so any weigh-in in the window counts.
        counts = mean !== null;
        const height = typeof a.height === 'number' ? a.height : null;
        if (counts && height) overrides.bmi = { kind: 'measured', value: (mean as number) / (height / 100) ** 2, sd: 0 };
        else counts = false;
        break;
      }
      case 'fitness': {
        // Like weight, any reading in the window counts.
        const input = mean !== null ? fitnessInput(a, mean) : null;
        counts = input !== null;
        if (input) overrides.fitness = input;
        break;
      }
    }
    status.push({ habit: h.id, days: values.length, mean, counts, streak });
  }
  return { overrides, status };
}

/** The BMI for a weight at the quiz height, or the quiz BMI. */
export function bmiFor(a: Answers, weight: number | null): number | null {
  if (weight === null) return bmiOf(a);
  return typeof a.height === 'number' ? weight / (a.height / 100) ** 2 : null;
}

/**
 * Days in a row with every daily habit checked in, ending today or yesterday,
 * so the streak holds until the day is over.
 */
export function dayStreak(checkIns: CheckIn[], daily: HabitId[], today: string): number {
  if (daily.length === 0) return 0;
  const byDay = new Map<string, Set<HabitId>>();
  for (const c of checkIns) {
    const s = byDay.get(c.day) ?? new Set<HabitId>();
    s.add(c.habit);
    byDay.set(c.day, s);
  }
  const full = (day: string) => daily.every((h) => byDay.get(day)?.has(h));
  let day = full(today) ? today : addDays(today, -1);
  let n = 0;
  while (full(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** The longest run of full days. */
export function bestStreak(checkIns: CheckIn[], daily: HabitId[]): number {
  if (daily.length === 0) return 0;
  const byDay = new Map<string, Set<HabitId>>();
  for (const c of checkIns) {
    const s = byDay.get(c.day) ?? new Set<HabitId>();
    s.add(c.habit);
    byDay.set(c.day, s);
  }
  const days = [...byDay.keys()].filter((d) => daily.every((h) => byDay.get(d)?.has(h))).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev !== null && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
