/**
 * The engine on real data: the Netherlands bundle and baseline.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { estimate, prepare, simulate, tableLifeExpectancy } from '../src';
import type { BaselineTable, EvidenceBundle, Profile, Sex } from '../src';

const ROOT = join(__dirname, '../..');
const bundle = JSON.parse(readFileSync(join(ROOT, 'evidence/bundles/NL.json'), 'utf8')) as EvidenceBundle;

function baseline(sex: Sex): BaselineTable {
  const d = JSON.parse(readFileSync(join(ROOT, `baseline/data/eurostat/NL-${sex}.json`), 'utf8'));
  return {
    lifeTable: { country: 'NL', sex, year: d.lifeTable.year, mx: d.lifeTable.mx, officialE0: d.lifeTable.officialE0, sourceId: d.lifeTable.sourceId },
    causeShares: { country: 'NL', sex, bands: d.causeShares.bands, sourceId: d.causeShares.sourceId },
  };
}

const opts = { runs: 2000, maxAge: 110 };

describe('Netherlands, real evidence', () => {
  it('keeps people who answer "not sure" to everything near the national figure', () => {
    const b = baseline('female');
    const profile: Profile = {
      age: 40,
      sex: 'female',
      country: 'NL',
      inputs: { smoking: { kind: 'unsure' }, bmi: { kind: 'unsure' }, physicalActivity: { kind: 'unsure' }, fruitVeg: { kind: 'unsure' } },
    };
    const r = simulate(prepare(bundle, b, profile, opts), opts.runs);
    const national = tableLifeExpectancy(b.lifeTable.mx, 40);
    const mean = r.survival.reduce((s, p, i, a) => (i < a.length - 1 ? s + (p.mean + (a[i + 1]?.mean ?? 0)) / 2 : s), 0) + 40;
    expect(Math.abs(mean - national)).toBeLessThan(0.5);
    expect(r.lifeExpectancy.p90 - r.lifeExpectancy.p10).toBeGreaterThan(1);
  });

  it('ranks quitting first for a heavy smoker and finishes inside the time budget', () => {
    const profile: Profile = {
      age: 45,
      sex: 'male',
      country: 'NL',
      inputs: {
        smoking: { kind: 'level', level: 'current' },
        bmi: { kind: 'measured', value: 27, sd: 0.5 },
        physicalActivity: { kind: 'measured', value: 300, sd: 150 },
        fruitVeg: { kind: 'level', level: '1-4' },
      },
    };
    const t0 = performance.now();
    const e = estimate(bundle, baseline('male'), profile, opts);
    const ms = performance.now() - t0;
    expect(e.levers.ranked[0]?.factor).toBe('smoking');
    expect(e.levers.ranked[0]!.yearsGained.p50).toBeGreaterThan(2);
    expect(e.result.lifeExpectancy.p50).toBeLessThan(tableLifeExpectancy(baseline('male').lifeTable.mx, 45));
    const shareSum = e.result.causes.reduce((s, c) => s + c.share.p50, 0);
    expect(shareSum).toBeGreaterThan(0.95);
    expect(ms).toBeLessThan(5000);
  });

  it('gives an inactive person years from reaching the activity guideline', () => {
    const u = { kind: 'unsure' as const };
    const profile: Profile = {
      age: 40,
      sex: 'female',
      country: 'NL',
      inputs: { smoking: u, bmi: u, fruitVeg: u, physicalActivity: { kind: 'measured', value: 0, sd: 0 } },
    };
    const e = estimate(bundle, baseline('female'), profile, opts);
    const pa = e.levers.ranked.find((l) => l.factor === 'physicalActivity');
    expect(pa?.toLevel).toBe('450-<900');
    expect(pa!.yearsGained.p50).toBeGreaterThan(2);
    expect(pa!.yearsGained.p10).toBeGreaterThan(0);
  });

  it('brings a long-ago quitter close to a never-smoker, and a recent quitter less so', () => {
    const u = { kind: 'unsure' as const };
    const run = (smoking: Profile['inputs'][string]) =>
      simulate(prepare(bundle, baseline('male'), { age: 60, sex: 'male', country: 'NL', inputs: { bmi: u, physicalActivity: u, fruitVeg: u, smoking } }, opts), opts.runs)
        .lifeExpectancy.p50;
    const never = run({ kind: 'level', level: 'never' });
    const current = run({ kind: 'level', level: 'current' });
    const long = run({ kind: 'former', level: 'never', formerLevel: 'current', yearsSince: 35 });
    const recent = run({ kind: 'former', level: 'never', formerLevel: 'current', yearsSince: 2 });
    expect(never - long).toBeLessThan(0.6);
    expect(recent).toBeLessThan(long);
    expect(recent).toBeGreaterThan(current);
  });

  it('keeps the average sleeper and road user near the national figure, and costs a heavy rider years', () => {
    const b = baseline('male');
    const all = (extra: Profile['inputs']): Profile => ({
      age: 30,
      sex: 'male',
      country: 'NL',
      inputs: { smoking: { kind: 'level', level: 'never' }, bmi: { kind: 'measured', value: 23, sd: 0 }, ...extra },
    });
    const mean = (p: Profile) => {
      const r = simulate(prepare(bundle, b, p, opts), opts.runs);
      return r.lifeExpectancy.p50;
    };
    const unsure = mean(all({ sleepDuration: { kind: 'unsure' }, carTravel: { kind: 'unsure' }, motorbike: { kind: 'unsure' } }));
    const sevenHours = mean(all({ sleepDuration: { kind: 'measured', value: 7, sd: 0 }, carTravel: { kind: 'unsure' }, motorbike: { kind: 'unsure' } }));
    const rider = mean(all({ sleepDuration: { kind: 'unsure' }, carTravel: { kind: 'unsure' }, motorbike: { kind: 'measured', value: 300, sd: 0 } }));
    const noBike = mean(all({ sleepDuration: { kind: 'unsure' }, carTravel: { kind: 'unsure' }, motorbike: { kind: 'measured', value: 0, sd: 0 } }));
    expect(sevenHours - unsure).toBeGreaterThan(0);
    expect(sevenHours - unsure).toBeLessThan(1);
    expect(noBike - rider).toBeGreaterThan(0.3);
  });

  it('places fitness against the average for age and sex, lets it replace exercise, and steps the lever 1 MET', () => {
    const b = baseline('male');
    const u = { kind: 'unsure' as const };
    const inactive = { kind: 'measured' as const, value: 0, sd: 0 };
    const profile = (extra: Profile['inputs']): Profile => ({ age: 40, sex: 'male', country: 'NL', inputs: { smoking: u, bmi: u, fruitVeg: u, physicalActivity: inactive, ...extra } });
    const le = (p: Profile) => simulate(prepare(bundle, b, p, opts), opts.runs).lifeExpectancy.p50;
    const average = le(profile({ fitness: { kind: 'measured', value: 0, sd: 0 } }));
    const fit = le(profile({ fitness: { kind: 'measured', value: 2, sd: 0 } }));
    const unfit = le(profile({ fitness: { kind: 'measured', value: -3, sd: 0 } }));
    expect(fit).toBeGreaterThan(average + 1);
    expect(unfit).toBeLessThan(average - 1);
    // Inactive but of average fitness: exercise counts through fitness, so no penalty for inactivity.
    const noFitness = le(profile({}));
    expect(average).toBeGreaterThan(noFitness + 0.5);
    const e = estimate(bundle, b, profile({ fitness: { kind: 'measured', value: 0.2, sd: 5.02 / 3.5 } }), opts);
    expect(e.levers.ranked.find((l) => l.factor === 'physicalActivity')).toBeUndefined();
    const lever = e.levers.ranked.find((l) => l.factor === 'fitness');
    expect(lever?.fromLevel).toBe('-0.5-<0.5');
    expect(lever?.toLevel).toBe('0.5-<1.5');
    expect(lever!.yearsGained.p10).toBeGreaterThan(0);
    // At the top group there is no step left.
    const top = estimate(bundle, b, profile({ fitness: { kind: 'measured', value: 4, sd: 0 } }), opts);
    expect(top.levers.ranked.find((l) => l.factor === 'fitness')).toBeUndefined();
  });
});
