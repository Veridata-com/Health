/**
 * Math tests for the engine. The inputs here are hand-built test cases with
 * known answers (constant hazards, exact symmetries). They check the math,
 * not the evidence; real data is checked in validation.test.ts.
 */
import { describe, expect, it } from 'vitest';
import {
  combineVo2,
  estimate,
  levelForValue,
  prepare,
  simulate,
  tableLifeExpectancy,
  runAllLevers,
} from '../src';
import type { BaselineTable, EvidenceBundle, Factor, Profile } from '../src';

const AGES = 111;

function constantBaseline(m: number): BaselineTable {
  return {
    lifeTable: { country: 'TEST', sex: 'male', year: 2000, mx: Array(AGES).fill(m), officialE0: 0, sourceId: 'test' },
    causeShares: {
      country: 'TEST',
      sex: 'male',
      bands: [{ ages: { min: 0, max: 110 }, shares: { lung: 0.2, heart: 0.5, other: 0.3 } }],
      sourceId: 'test',
    },
  };
}

const smoking: Factor = {
  id: 'smoking',
  chapter: 'substances',
  grade: 'A',
  levels: ['never', 'former', 'current'],
  risks: [
    { level: 'current', cause: 'lung', risk: { rr: 10, low: 8, high: 12.5, sourceId: 't1' } },
    { level: 'former', cause: 'lung', risk: { rr: 3, low: 2.5, high: 3.6, sourceId: 't2' } },
    { level: 'current', cause: 'heart', risk: { rr: 2, low: 1.8, high: 2.2, sourceId: 't3' } },
  ],
  prevalence: [{ ages: { min: 0, max: 110 }, sex: 'male', shares: { never: 0.5, former: 0.3, current: 0.2 }, sourceId: 'p' }],
  decay: {
    fromLevel: 'current',
    points: [
      { years: 0, remaining: 1 },
      { years: 10, remaining: 0.3 },
      { years: 30, remaining: 0.05 },
    ],
    sourceId: 'd',
  },
  leverTarget: { level: 'never', sourceId: 'lt' },
};

const activity: Factor = {
  id: 'activity',
  chapter: 'movement',
  grade: 'C',
  levels: ['low', 'mid', 'high'],
  cutpoints: [600, 3000],
  risks: [
    { level: 'low', cause: 'heart', risk: { rr: 1.4, low: 1.3, high: 1.5, sourceId: 'a1' } },
    { level: 'mid', cause: 'heart', risk: { rr: 1.1, low: 1.0, high: 1.2, sourceId: 'a2' } },
  ],
  prevalence: [{ ages: { min: 0, max: 110 }, sex: 'male', shares: { low: 0.3, mid: 0.5, high: 0.2 }, sourceId: 'p2' }],
  mediation: [{ through: 'smoking', share: 0.5, sourceId: 'm' }],
  leverTarget: { level: 'high', sourceId: 'lt2' },
};

const bundle: EvidenceBundle = {
  version: 'test-1',
  causes: [{ id: 'lung' }, { id: 'heart' }, { id: 'other' }],
  factors: [smoking, activity],
};

const opts = { runs: 400, maxAge: 110 };
const base = (inputs: Profile['inputs']): Profile => ({ age: 40, sex: 'male', country: 'TEST', inputs });

describe('life table', () => {
  it('matches the closed form for a constant hazard', () => {
    const m = 0.02;
    const p = Math.exp(-m);
    let expected = 0;
    for (let n = 0; n < 110 - 40; n++) expected += (p ** n + p ** (n + 1)) / 2;
    expected += p ** 70 / 2; // the last age closes the table with q = 1
    expect(tableLifeExpectancy(Array(AGES).fill(m), 40)).toBeCloseTo(40 + expected, 10);
  });

  it('gives exactly the national result when no factor is answered', () => {
    const b = constantBaseline(0.02);
    const r = simulate(prepare(bundle, b, base({}), opts), opts.runs);
    const national = tableLifeExpectancy(b.lifeTable.mx, 40);
    expect(r.lifeExpectancy.p10).toBeCloseTo(national, 10);
    expect(r.lifeExpectancy.p90).toBeCloseTo(national, 10);
  });

  it('cause shares add up to one', () => {
    const r = simulate(prepare(bundle, constantBaseline(0.02), base({ smoking: { kind: 'level', level: 'current' } }), opts), opts.runs);
    const total = r.causes.reduce((s, c) => s + c.share.p50, 0);
    expect(total).toBeGreaterThan(0.97);
    expect(total).toBeLessThan(1.03);
    const ageTotal = r.ageAtDeath.reduce((s, a) => s + a.share, 0);
    expect(ageTotal).toBeCloseTo(1, 10);
  });

  it('survival starts at one and only falls', () => {
    const r = simulate(prepare(bundle, constantBaseline(0.02), base({ smoking: { kind: 'unsure' } }), opts), opts.runs);
    expect(r.survival[0]!.mean).toBeCloseTo(1, 10);
    for (let i = 1; i < r.survival.length; i++) expect(r.survival[i]!.mean).toBeLessThanOrEqual(r.survival[i - 1]!.mean);
  });
});

describe('personal adjustment', () => {
  const b = constantBaseline(0.02);
  const le = (inputs: Profile['inputs']) => simulate(prepare(bundle, b, base(inputs), opts), opts.runs).lifeExpectancy;
  const national = tableLifeExpectancy(b.lifeTable.mx, 40);

  it('ranks never above national above current', () => {
    expect(le({ smoking: { kind: 'level', level: 'never' } }).p50).toBeGreaterThan(national);
    expect(le({ smoking: { kind: 'level', level: 'current' } }).p50).toBeLessThan(national);
  });

  it('gives a wider range for "not sure" than for a known level', () => {
    const unsure = le({ smoking: { kind: 'unsure' } });
    const known = le({ smoking: { kind: 'level', level: 'never' } });
    expect(unsure.p90 - unsure.p10).toBeGreaterThan(known.p90 - known.p10);
  });

  it('is stable: the same answers give the same result', () => {
    const a = le({ smoking: { kind: 'unsure' } });
    const c = le({ smoking: { kind: 'unsure' } });
    expect(a).toEqual(c);
  });

  it('lets risk fade after quitting', () => {
    const justQuit = le({ smoking: { kind: 'former', level: 'never', formerLevel: 'current', yearsSince: 0 } }).p50;
    const longAgo = le({ smoking: { kind: 'former', level: 'never', formerLevel: 'current', yearsSince: 30 } }).p50;
    const current = le({ smoking: { kind: 'level', level: 'current' } }).p50;
    const never = le({ smoking: { kind: 'level', level: 'never' } }).p50;
    expect(justQuit).toBeGreaterThan(current);
    expect(longAgo).toBeGreaterThan(justQuit);
    expect(longAgo).toBeLessThan(never);
  });

  it('shrinks a mediated effect when the mediator is answered', () => {
    const alone = le({ activity: { kind: 'level', level: 'high' } }).p50 - le({ activity: { kind: 'level', level: 'low' } }).p50;
    const never = { kind: 'level', level: 'never' } as const;
    const withMediator =
      le({ smoking: never, activity: { kind: 'level', level: 'high' } }).p50 -
      le({ smoking: never, activity: { kind: 'level', level: 'low' } }).p50;
    expect(alone).toBeGreaterThan(0);
    expect(withMediator).toBeGreaterThan(0);
    expect(withMediator).toBeLessThan(alone * 0.75);
  });

  it('maps measured values to levels with cutpoints', () => {
    expect(levelForValue(activity, 100)).toBe('low');
    expect(levelForValue(activity, 600)).toBe('mid');
    expect(levelForValue(activity, 5000)).toBe('high');
  });
});

describe('levers', () => {
  const b = constantBaseline(0.02);
  it('gives a positive paired gain for quitting and ranks only A and B', () => {
    const p = prepare(bundle, b, base({ smoking: { kind: 'level', level: 'current' }, activity: { kind: 'measured', value: 300, sd: 100 } }), opts);
    const before = simulate(p, opts.runs);
    const { ranked, unranked } = runAllLevers(p, opts.runs, before);
    expect(ranked.map((l) => l.factor)).toEqual(['smoking']);
    expect(unranked.map((l) => l.factor)).toEqual(['activity']);
    const quit = ranked[0]!;
    expect(quit.yearsGained.p10).toBeGreaterThan(0);
    expect(quit.yearsGained.p10).toBeLessThan(quit.yearsGained.p90);
    expect(quit.causeChanges[0]!.cause).toBe('lung');
  });

  it('offers no lever for a habit already at target or unsure', () => {
    const p = prepare(bundle, b, base({ smoking: { kind: 'level', level: 'never' }, activity: { kind: 'unsure' } }), opts);
    const { ranked, unranked } = runAllLevers(p, opts.runs, simulate(p, opts.runs));
    expect(ranked).toHaveLength(0);
    expect(unranked).toHaveLength(0);
  });
});

describe('estimate', () => {
  it('reports every step and runs 2,000 simulations quickly', () => {
    const steps: string[] = [];
    const t0 = performance.now();
    const e = estimate(bundle, constantBaseline(0.02), base({ smoking: { kind: 'level', level: 'current' } }), { runs: 2000, maxAge: 110 }, (ev) => steps.push(ev.step));
    const ms = performance.now() - t0;
    expect(steps).toEqual(['lifeTable', 'factors', 'simulations', 'levers']);
    expect(e.result.sampledDeaths).toHaveLength(2000);
    expect(ms).toBeLessThan(3000);
  });
});

describe('VO2max', () => {
  it('combines by precision and narrows the error', () => {
    const model = { sd: { lab: 1.5, field: 3, watch: 4, nonExercise: 6 }, driftPerMonth: 0, sourceId: 'v' };
    const c = combineVo2([{ value: 40, source: 'lab', monthsAgo: 0 }, { value: 46, source: 'watch', monthsAgo: 0 }], model);
    expect(c.value).toBeCloseTo((40 / 2.25 + 46 / 16) / (1 / 2.25 + 1 / 16), 10);
    expect(c.sd).toBeLessThan(1.5);
  });
});

describe('evidence row options', () => {
  const allCause: Factor = {
    id: 'bmiTest',
    chapter: 'you',
    grade: 'A',
    levels: ['normal', 'high'],
    risks: [{ level: 'high', cause: '*', sex: 'male', risk: { rr: 1.5, low: 1.4, high: 1.6, ciLevel: 99, sourceId: 'x' } }],
    prevalence: [{ ages: { min: 0, max: 110 }, sex: 'male', shares: { normal: 0.5, high: 0.5 }, sourceId: 'p' }],
  };
  const b2: EvidenceBundle = { version: 't2', causes: bundle.causes, factors: [allCause] };
  it('applies an all-cause row to every cause and leaves cause shares unchanged', () => {
    const r = simulate(prepare(b2, constantBaseline(0.02), base({ bmiTest: { kind: 'level', level: 'high' } }), opts), opts.runs);
    const heart = r.causes.find((c) => c.cause === 'heart')!.share.p50;
    expect(heart).toBeCloseTo(0.5, 2);
    expect(r.lifeExpectancy.p50).toBeLessThan(tableLifeExpectancy(Array(AGES).fill(0.02), 40));
  });
  it('rejects an interval level it does not know', () => {
    const bad: EvidenceBundle = { ...b2, factors: [{ ...allCause, risks: [{ ...allCause.risks[0]!, risk: { rr: 1.5, low: 1.4, high: 1.6, ciLevel: 80, sourceId: 'x' } }] }] };
    expect(() => simulate(prepare(bad, constantBaseline(0.02), base({ bmiTest: { kind: 'level', level: 'high' } }), opts), 10)).toThrow();
  });
});
