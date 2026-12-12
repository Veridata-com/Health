/**
 * Check-ins to model inputs: the rolling window, the minimum days, the
 * smoke-free rule and the streaks.
 */
import { describe, expect, it } from 'vitest';
import type { CheckIn, HabitId } from '../src/tracking/habits';
import { addDays, bestStreak, dayStreak, habitsFor, MIN_DAYS, SMOKE_FREE_DAYS, trackedInputs, WINDOW_DAYS } from '../src/tracking/habits';

const TODAY = '2026-12-12';
const base = { age: 40, sex: 'female', country: 'NL', height: 170, weight: 65, smoking: 'never', alcohol: 'current', drinksPerWeek: 3 };

function days(habit: HabitId, n: number, value: number | ((i: number) => number), from = TODAY): CheckIn[] {
  return Array.from({ length: n }, (_, i) => ({ day: addDays(from, -i), habit, value: typeof value === 'function' ? value(i) : value, at: '' }));
}

describe('tracked inputs', () => {
  it('keeps the quiz answer until there are 7 check-ins, then uses the mean', () => {
    const few = trackedInputs(base, days('sleep', MIN_DAYS - 1, 6), TODAY);
    expect(few.overrides.sleepDuration).toBeUndefined();
    expect(few.status.find((s) => s.habit === 'sleep')?.counts).toBe(false);
    const enough = trackedInputs(base, days('sleep', MIN_DAYS, (i) => (i % 2 ? 6 : 8)), TODAY);
    expect(enough.overrides.sleepDuration).toEqual({ kind: 'measured', value: (4 * 8 + 3 * 6) / 7, sd: 0 });
  });

  it('only counts the last 30 days', () => {
    const old = days('sleep', 10, 5, addDays(TODAY, -WINDOW_DAYS));
    expect(trackedInputs(base, old, TODAY).overrides.sleepDuration).toBeUndefined();
  });

  it('turns daily exercise minutes into MET-minutes a week at moderate effort', () => {
    const r = trackedInputs(base, days('activity', 10, 30), TODAY);
    expect(r.overrides.physicalActivity).toEqual({ kind: 'measured', value: 30 * 4 * 7, sd: 0 });
  });

  it('maps fruit and vegetable portions to the study levels', () => {
    expect(trackedInputs(base, days('fruitVeg', 7, 5), TODAY).overrides.fruitVeg).toEqual({ kind: 'level', level: '>=5' });
    expect(trackedInputs(base, days('fruitVeg', 7, 2), TODAY).overrides.fruitVeg).toEqual({ kind: 'level', level: '1-4' });
    expect(trackedInputs(base, days('fruitVeg', 7, 0), TODAY).overrides.fruitVeg).toEqual({ kind: 'level', level: '0' });
  });

  it('turns drinks a day into grams a day', () => {
    expect(trackedInputs(base, days('alcohol', 7, 3), TODAY).overrides.alcohol).toEqual({ kind: 'level', level: '25-<45' });
  });

  it('keeps never drinkers who log no drinks at never', () => {
    const never = { ...base, alcohol: 'never' };
    expect(habitsFor(never).some((h) => h.id === 'alcohol')).toBe(false);
    const unsure = { ...base, alcohol: 'unsure' };
    expect(trackedInputs(unsure, days('alcohol', 7, 0), TODAY).overrides.alcohol).toEqual({ kind: 'level', level: 'occasional' });
  });

  it('treats a smoker as stopped only after 30 smoke-free days in a row', () => {
    const smoker = { ...base, smoking: 'current' };
    const almost = trackedInputs(smoker, days('smokeFree', SMOKE_FREE_DAYS - 1, 1), TODAY);
    expect(almost.overrides.smoking).toBeUndefined();
    expect(almost.status.find((s) => s.habit === 'smokeFree')?.streak).toBe(SMOKE_FREE_DAYS - 1);
    const done = trackedInputs(smoker, days('smokeFree', SMOKE_FREE_DAYS, 1), TODAY);
    expect(done.overrides.smoking).toEqual({ kind: 'former', level: 'never', formerLevel: 'current', yearsSince: SMOKE_FREE_DAYS / 365.25 });
    const slip = [...days('smokeFree', SMOKE_FREE_DAYS, 1)];
    slip[5] = { ...(slip[5] as CheckIn), value: 0 };
    expect(trackedInputs(smoker, slip, TODAY).overrides.smoking).toBeUndefined();
  });

  it('uses any weigh-in in the window for BMI', () => {
    const r = trackedInputs(base, days('weight', 1, 72.25), TODAY);
    expect(r.overrides.bmi).toEqual({ kind: 'measured', value: 72.25 / 1.7 ** 2, sd: 0 });
  });
});

describe('streaks', () => {
  const daily: HabitId[] = ['sleep', 'activity'];
  const full = (n: number, from = TODAY) => [...days('sleep', n, 7, from), ...days('activity', n, 30, from)];

  it('counts full days in a row and holds until today is over', () => {
    expect(dayStreak(full(4), daily, TODAY)).toBe(4);
    expect(dayStreak(full(4, addDays(TODAY, -1)), daily, TODAY)).toBe(4);
    expect(dayStreak(full(4, addDays(TODAY, -2)), daily, TODAY)).toBe(0);
  });

  it('needs every daily habit for a day to count', () => {
    expect(dayStreak(days('sleep', 5, 7), daily, TODAY)).toBe(0);
  });

  it('finds the longest run', () => {
    expect(bestStreak([...full(3), ...full(5, addDays(TODAY, -10))], daily)).toBe(5);
  });
});
