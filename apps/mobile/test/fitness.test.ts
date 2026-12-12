/**
 * Fitness: a VO2max is placed against the average for the same age and sex,
 * watch readings carry the watch error, and once fitness is known it takes
 * the place of exercise in the check-in.
 */
import { describe, expect, it } from 'vitest';
import type { EvidenceBundle } from '@vitalic/engine';
import bundleJson from '@vitalic/evidence/bundles/NL.json';
import { driversFor } from '../src/data/drivers';
import { fitnessNorm, MET_ML, relativeMets, WATCH_SD } from '../src/quiz/fitness';
import { fitnessInput, toProfile } from '../src/quiz/profile';
import type { CheckIn } from '../src/tracking/habits';
import { addDays, habitsFor, meetsTarget, trackedInputs } from '../src/tracking/habits';

const TODAY = '2026-12-12';
const quiz = { age: 40, sex: 'male', country: 'NL', fitnessSource: 'watch', vo2max: 55 };

describe('fitness', () => {
  it('uses the HUNT 3 averages, straight between the middles of the age groups', () => {
    // Loe 2013, Table 2: men 30-39 49.1 (7.5), 40-49 47.2 (7.7); 40 sits halfway between 35 and 45.
    expect(fitnessNorm(35, 'male')).toEqual({ mean: 49.1, sd: 7.5 });
    expect(fitnessNorm(40, 'male').mean).toBeCloseTo(48.15, 2);
    // Flat past the first and last middles.
    expect(fitnessNorm(18, 'female')).toEqual({ mean: 43, sd: 7.7 });
    expect(fitnessNorm(95, 'female')).toEqual({ mean: 28.3, sd: 5.2 });
  });

  it('turns a watch VO2max into METs from average with the watch error', () => {
    const input = fitnessInput(quiz);
    expect(input).toEqual({ kind: 'measured', value: relativeMets(55, 40, 'male'), sd: WATCH_SD / MET_ML });
    expect(relativeMets(55, 40, 'male')).toBeCloseTo((55 - 48.15) / 3.5, 2);
    expect(fitnessInput({ ...quiz, fitnessSource: 'lab' })).toMatchObject({ sd: 0 });
  });

  it('leaves fitness out when it is not known', () => {
    expect(toProfile({ ...quiz, fitnessSource: 'no' }).inputs.fitness).toBeUndefined();
    expect(toProfile({ ...quiz, vo2max: 'unsure' }).inputs.fitness).toBeUndefined();
    expect(toProfile(quiz).inputs.fitness).toBeDefined();
  });

  it('swaps the exercise check-in for fitness readings once fitness is known', () => {
    const without = habitsFor({ ...quiz, fitnessSource: 'no' }).map((h) => h.id);
    expect(without).toContain('activity');
    expect(without).not.toContain('fitness');
    const ids = habitsFor(quiz).map((h) => h.id);
    expect(ids).toContain('fitness');
    expect(ids).not.toContain('activity');
    const readings: CheckIn[] = [
      { day: addDays(TODAY, -3), habit: 'fitness', value: 56, at: '' },
      { day: TODAY, habit: 'fitness', value: 58, at: '' },
    ];
    const t = trackedInputs(quiz, readings, TODAY);
    expect(t.overrides.fitness).toEqual({ kind: 'measured', value: relativeMets(57, 40, 'male'), sd: WATCH_SD / MET_ML });
    expect(t.status.find((s) => s.habit === 'fitness')?.counts).toBe(true);
    expect(meetsTarget('fitness', 58.5, undefined, quiz)).toBe(true);
    expect(meetsTarget('fitness', 57, undefined, quiz)).toBe(false);
  });

  it('shows the per-MET risk from the paper among the drivers of a cause', () => {
    const d = driversFor(bundleJson as unknown as EvidenceBundle, 'ischaemicHeart', 'male', () => null).find((x) => x.factor === 'fitness');
    // Kodama 2009: 0.87 (0.84 to 0.90) per 1 MET higher.
    expect(d?.strongest).toMatchObject({ rr: 0.87, low: 0.84, high: 0.9 });
    expect(d?.specific).toBe(false);
    expect(d?.mine).toBeNull();
  });
});
