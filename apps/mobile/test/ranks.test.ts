/**
 * Ranks per marker: where the quiz places you, proof to move up, kind
 * windows, weekly substance check-ins and the bonus points.
 */
import { describe, expect, it } from 'vitest';
import type { Answers } from '../src/quiz/definition';
import { computeRanks, markersFor, mondayOf, PROOF_DAYS, quizRank, rankBonus, RANK_XP, ROOT_DAYS, stepOf, stepValue, weekValue } from '../src/ranks/engine';
import type { WeekEntry } from '../src/ranks/engine';
import type { CheckIn, HabitId } from '../src/tracking/habits';
import { addDays, habitsFor } from '../src/tracking/habits';

const TODAY = '2026-12-16'; // a Wednesday
const base: Answers = { age: 40, sex: 'female', country: 'NL', height: 170, weight: 65, smoking: 'never', alcohol: 'current', drinksPerWeek: 3, sleepHours: 5, fruitVeg: '0' };

function days(habit: HabitId, n: number, value: number | ((i: number) => number), to = TODAY): CheckIn[] {
  return Array.from({ length: n }, (_, i) => ({ day: addDays(to, -(n - 1 - i)), habit, value: typeof value === 'function' ? value(i) : value, at: '' }));
}

const rankOf = (marker: Parameters<typeof quizRank>[0], answers: Answers, checkIns: CheckIn[], weeks: WeekEntry[] = []) =>
  computeRanks({ answers, markers: [marker], checkIns, weeks, start: null, today: TODAY })[0]!;

describe('steps', () => {
  it('centers sleep on 7 hours, one step per hour away', () => {
    expect([4, 5, 6, 7, 8, 9, 10].map((h) => stepOf('sleep', h))).toEqual([0, 1, 2, 3, 2, 1, 0]);
    expect(stepOf('sleep', 6.5)).toBe(3);
  });
  it('uses the alcohol level bounds in drinks a week', () => {
    expect(stepOf('alcohol', 0)).toBe(3);
    expect(stepOf('alcohol', 17)).toBe(3);
    expect(stepOf('alcohol', 18)).toBe(2);
    expect(stepOf('alcohol', 50)).toBe(0);
    for (const k of [1, 2, 3]) expect(stepOf('alcohol', stepValue('alcohol', k, base) as number)).toBe(k);
  });
  it('gives each step value its own step', () => {
    for (const m of ['movement', 'diet', 'smoking'] as const) for (const k of [1, 2, 3]) expect(stepOf(m, stepValue(m, k, base) as number)).toBeGreaterThanOrEqual(k);
  });
});

describe('quiz rank', () => {
  it('places from the answers and never above Tree', () => {
    expect(quizRank('sleep', { ...base, sleepHours: 7 })).toBe(3);
    expect(quizRank('diet', { ...base, fruitVeg: '1-4' })).toBe(1);
    expect(quizRank('smoking', { ...base, smoking: 'current' })).toBe(0);
  });
  it('lists markers for the habits that apply', () => {
    const a = { ...base, smoking: 'current' };
    expect(markersFor(a, habitsFor(a))).toEqual(['sleep', 'movement', 'diet', 'alcohol', 'smoking']);
    const b = { ...base, alcohol: 'never' };
    expect(markersFor(b, habitsFor(b))).not.toContain('alcohol');
  });
});

describe('daily proof', () => {
  it('needs the step on most days of two weeks', () => {
    const almost = rankOf('sleep', base, days('sleep', PROOF_DAYS - 1, 6));
    expect(almost.rank).toBe(1);
    expect(almost.next).toMatchObject({ have: PROOF_DAYS - 1, need: PROOF_DAYS });
    const proven = rankOf('sleep', base, days('sleep', PROOF_DAYS, 6));
    expect(proven.rank).toBe(2);
    expect(proven.ups).toEqual([{ rank: 2, day: TODAY }]);
  });
  it('climbs several steps at once when the proof covers them', () => {
    expect(rankOf('sleep', base, days('sleep', 14, 7)).rank).toBe(3);
  });
  it('earns Deep roots only by holding the top step for four weeks', () => {
    const top = { ...base, sleepHours: 7 };
    expect(rankOf('sleep', top, []).rank).toBe(3);
    expect(rankOf('sleep', top, days('sleep', ROOT_DAYS, 7)).rank).toBe(4);
  });
  it('keeps a rank after a bad week and only lowers progress', () => {
    const good = days('sleep', 14, 6, addDays(TODAY, -7));
    const bad = days('sleep', 7, 4);
    const r = rankOf('sleep', base, [...good, ...bad]);
    expect(r.rank).toBe(2);
    expect(r.next!.have).toBeLessThan(PROOF_DAYS);
  });
});

describe('weekly substances', () => {
  const smoker = { ...base, smoking: 'current' };
  const week = mondayOf(TODAY);
  const entry = (w: string, smokeFreeDays: number): WeekEntry => ({ week: w, smokeFreeDays, day: addDays(w, 6) < TODAY ? addDays(w, 6) : TODAY });
  it('needs two of the last three weeks on the step', () => {
    expect(rankOf('smoking', smoker, [], [entry(week, 4)]).rank).toBe(0);
    const r = rankOf('smoking', smoker, [], [entry(addDays(week, -7), 4), entry(week, 4)]);
    expect(r.rank).toBe(2);
  });
  it('reaches Deep roots after thirty smoke-free days in a row', () => {
    expect(rankOf('smoking', smoker, days('smokeFree', 30, 1)).rank).toBe(4);
    expect(rankOf('smoking', smoker, days('smokeFree', 29, 1)).rank).toBe(3);
  });
  it('fills a week from five or more daily check-ins', () => {
    const logged = days('alcohol', 5, 2, addDays(week, 4));
    expect(weekValue('alcohol', week, [], logged)).toBe(14);
    expect(weekValue('alcohol', week, [], logged.slice(1))).toBeNull();
  });
});

describe('bonus', () => {
  it('pays for rank-ups on their day and for ticked tasks', () => {
    const r = rankOf('sleep', base, days('sleep', 14, 7));
    const bonus = rankBonus([r], [{ id: 'sleep.1.1', day: TODAY }]);
    expect(bonus[r.ups[0]!.day]! + (r.ups[0]!.day === TODAY ? 0 : bonus[TODAY]!)).toBeGreaterThanOrEqual(RANK_XP.rankUp);
    expect(Object.values(bonus).reduce((s, v) => s + v, 0)).toBe(r.ups.length * RANK_XP.rankUp + RANK_XP.task);
  });
});
