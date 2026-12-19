/**
 * Countries without a full official table (and "Other"): the approximate
 * tables must hit the UN life expectancy, and their extra spread must widen
 * the ranges without moving the middle much.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { prepare, simulate, tableLifeExpectancy } from '../src';
import type { BaselineTable, EvidenceBundle, Profile, Sex } from '../src';

const ROOT = join(__dirname, '../..');
const DIR = join(ROOT, 'baseline/data/approx');
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

function baseline(code: string, sex: Sex, logSd?: number): BaselineTable {
  const d = read(join(DIR, `${code}-${sex}.json`));
  return {
    lifeTable: { country: code, sex, year: d.lifeTable.year, mx: d.lifeTable.mx, officialE0: d.lifeTable.officialE0, sourceId: d.lifeTable.sourceId, logSd: logSd ?? d.lifeTable.logSd },
    causeShares: { country: code, sex, bands: d.causeShares.bands, sourceId: d.causeShares.sourceId },
  };
}

describe('approximate baselines', () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
  it('covers seven countries and "Other", for both sexes', () => {
    expect(files).toHaveLength(16);
  });
  for (const f of files) {
    const d = read(join(DIR, f));
    it(`${d.country} ${d.sex} reproduces the UN figure ${d.lifeTable.officialE0} and carries a spread`, () => {
      expect(d.lifeTable.mx).toHaveLength(111);
      expect(Math.abs(tableLifeExpectancy(d.lifeTable.mx, 0) - d.lifeTable.officialE0)).toBeLessThan(0.1);
      expect(d.lifeTable.logSd).toBeGreaterThan(0);
      const shares = d.causeShares.bands.map((b: { shares: Record<string, number> }) => Object.values(b.shares).reduce((a, v) => a + v, 0));
      for (const s of shares) expect(s).toBeCloseTo(1, 6);
    });
  }

  it('gives "Other" a much wider range than a named country', () => {
    const bundle = read(join(ROOT, 'evidence/bundles/XX.json')) as EvidenceBundle;
    const profile: Profile = { age: 40, sex: 'female', country: 'XX', inputs: { smoking: { kind: 'level', level: 'never' } } };
    const opts = { runs: 1000, maxAge: 110 };
    const width = (b: BaselineTable) => {
      const r = simulate(prepare(bundle, b, profile, opts), opts.runs).lifeExpectancy;
      return { width: r.p90 - r.p10, mid: r.p50 };
    };
    const none = width(baseline('XX', 'female', 0));
    const other = width(baseline('XX', 'female'));
    const japan = width(baseline('JP', 'female'));
    expect(other.width).toBeGreaterThan(none.width + 8);
    expect(japan.width).toBeLessThan(other.width);
    expect(Math.abs(other.mid - none.mid)).toBeLessThan(1.5);
  });
});
