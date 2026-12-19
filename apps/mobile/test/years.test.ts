/**
 * What a task is worth: the same numbers as the lever calculation, nothing
 * for tasks that are not a habit change, and placeholder digits for free
 * users that never carry the real value.
 */
import { describe, expect, it } from 'vitest';
import { prepare, runLever, simulate } from '@vitalic/engine';
import type { BaselineTable, EvidenceBundle, FactorInput } from '@vitalic/engine';
import bundleJson from '@vitalic/evidence/bundles/NL.json';
import lifeJson from '@vitalic/baseline/data/eurostat/NL-female.json';
import { toProfile } from '../src/quiz/profile';
import type { Quest } from '../src/retention/engine';
import type { Snapshot } from '../src/storage/types';
import { hiddenYearsText, shownYearsText, yearsText } from '../src/years/format';
import { earnedSoFar, habitWorths, trackedProfile, worthForHabit, worthForQuest } from '../src/years/worth';
import type { WorthContext } from '../src/years/worth';

const bundle = bundleJson as unknown as EvidenceBundle;
const file = lifeJson as unknown as { lifeTable: BaselineTable['lifeTable'] & { year: number }; causeShares: BaselineTable['causeShares'] };
const baseline: BaselineTable = {
  lifeTable: { ...file.lifeTable, country: 'NL', sex: 'female' },
  causeShares: { ...file.causeShares, country: 'NL', sex: 'female' },
};
const RUNS = 300;
const OPTIONS = { runs: RUNS, maxAge: 110 };
// Short sleep, no exercise, few vegetables, a little alcohol: room to gain on most habits.
const answers = { age: 40, sex: 'female', country: 'NL', height: 170, weight: 68, smoking: 'never', alcohol: 'current', drinksPerWeek: 3, sleepHours: 5, fruitVeg: '1-4' };
const fmt = (v: number, d: number) => v.toFixed(d);

describe('habit worth', () => {
  const prepared = prepare(bundle, baseline, toProfile(answers), OPTIONS);
  const worths = habitWorths(prepared, RUNS, ['sleep', 'fruitVeg', 'weight']);

  it('matches the lever calculation for the same inputs', () => {
    const base = simulate(prepared, RUNS);
    const sleep = runLever(prepared, RUNS, 'sleepDuration', base)!;
    expect(worths.sleep).toEqual({ kind: 'reach', ...sleep.yearsGained });
    const fruit = runLever(prepared, RUNS, 'fruitVeg', base)!;
    expect(worths.fruitVeg).toEqual({ kind: 'reach', ...fruit.yearsGained });
    expect(worths.sleep!.p50).toBeGreaterThan(0);
  });

  it('values a habit already at its target as keeping it against the population mix', () => {
    // A BMI of 23.5 is in the lever target band, so there is nothing to reach.
    expect(worths.weight?.kind ?? 'keep').toBe('keep');
  });

  it('uses the check-ins in place of the quiz answers', () => {
    const overrides: Record<string, FactorInput> = { sleepDuration: { kind: 'measured', value: 7.2, sd: 0 } };
    const tracked = prepare(bundle, baseline, trackedProfile(toProfile(answers), overrides), OPTIONS);
    const w = habitWorths(tracked, RUNS, ['sleep']);
    expect(w.sleep?.kind ?? 'keep').toBe('keep');
  });

  it('has no worth for a habit the user was not sure about', () => {
    const unsure = prepare(bundle, baseline, toProfile({ ...answers, sleepHours: undefined } as never), OPTIONS);
    expect(habitWorths(unsure, RUNS, ['sleep']).sleep).toBeUndefined();
  });
});

describe('quest worth', () => {
  const ctx: WorthContext = {
    worths: { sleep: { kind: 'reach', p10: 0.2, p50: 0.6, p90: 1 }, fruitVeg: { kind: 'reach', p10: 0.5, p50: 1.1, p90: 1.6 }, weight: { kind: 'keep', p10: 0.1, p50: 0.3, p90: 0.5 } },
    daily: ['sleep', 'fruitVeg', 'activity'],
  };
  const q = (kind: Quest['kind'], habit?: Quest['habit']) => ({ kind, habit });

  it('maps habit quests to their habit', () => {
    expect(worthForQuest(q('target', 'sleep'), ctx)).toBe(ctx.worths.sleep);
    expect(worthForQuest(q('morningSleep'), ctx)).toBe(ctx.worths.sleep);
    expect(worthForQuest(q('weighIn', 'weight'), ctx)).toBe(ctx.worths.weight);
    expect(worthForHabit('sleep', ctx)).toBe(ctx.worths.sleep);
  });

  it('gives two targets the larger habit, since gains do not add up', () => {
    expect(worthForQuest(q('twoTargets'), ctx)).toBe(ctx.worths.fruitVeg);
  });

  it('has no worth for tasks that are not a habit change', () => {
    expect(worthForQuest(q('logAll'), ctx)).toBeNull();
    expect(worthForQuest(q('perfect'), ctx)).toBeNull();
    expect(worthForQuest(q('explore'), ctx)).toBeNull();
    expect(worthForQuest(q('target', 'activity'), ctx)).toBeNull();
  });
});

describe('earned so far', () => {
  it('reads the latest snapshot', () => {
    const snap = (day: string, p50: number): Snapshot => ({ day, lifeExpectancy: { p10: 80, p50: 82, p90: 84 }, gain: { p10: p50 - 0.2, p50, p90: p50 + 0.2 }, basis: [] });
    expect(earnedSoFar([snap('2026-12-03', 0.4), snap('2026-12-01', 0.1)])?.p50).toBe(0.4);
    expect(earnedSoFar([])).toBeNull();
  });
});

describe('years text', () => {
  it('prints the value with a sign', () => {
    expect(yearsText(1.44, fmt)).toBe('+1.4');
    expect(yearsText(-0.26, fmt)).toBe('−0.3');
  });

  it('never prints the real number for free users', () => {
    for (const source of ['quest', 'checkin', 'lever', 'whatIf', 'topbar', 'result']) {
      const hidden = hiddenYearsText(source, fmt);
      expect(hidden).toMatch(/^\+\d\.\d$/);
      // The same placeholder whatever the value, so the text cannot carry it.
      for (const value of [0.07, 0.5, 1.4, 3.26, 9.8, 12.4]) {
        expect(shownYearsText(value, false, source, fmt)).toBe(hidden);
        if (yearsText(value, fmt) !== hidden) expect(shownYearsText(value, false, source, fmt)).not.toContain(yearsText(value, fmt));
      }
      expect(shownYearsText(1.44, true, source, fmt)).toBe('+1.4');
    }
  });
});
