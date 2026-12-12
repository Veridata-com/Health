/**
 * The habits shown under each cause of death: cause-specific risks come
 * first when the studies have them, all-cause risks stand in otherwise,
 * and the numbers shown are the papers' own.
 */
import { describe, expect, it } from 'vitest';
import type { EvidenceBundle } from '@vitalic/engine';
import bundleJson from '@vitalic/evidence/bundles/NL.json';
import { driversFor } from '../src/data/drivers';

const bundle = bundleJson as unknown as EvidenceBundle;
const levels: Record<string, string> = { smoking: 'former', bmi: '25.0-<27.5', physicalActivity: '0', alcohol: 'never', sleepDuration: '7', fruitVeg: '1-4' };
const levelOf = (f: string) => levels[f] ?? null;

describe('drivers of a cause', () => {
  it('puts smoking first for lung cancer, measured for that cause', () => {
    const d = driversFor(bundle, 'lungCancer', 'female', levelOf);
    expect(d[0]?.factor).toBe('smoking');
    expect(d[0]?.specific).toBe(true);
    // Thun et al. 2013, current smokers, women: 25.66 (23.17 to 28.40).
    expect(d[0]?.strongest).toMatchObject({ level: 'current', rr: 25.66, low: 23.17, high: 28.4 });
    expect(d[0]?.mine?.level).toBe('former');
  });

  it('uses all-cause risks for dementia, where no study measured the cause alone', () => {
    const d = driversFor(bundle, 'dementia', 'male', levelOf);
    expect(d.length).toBeGreaterThan(0);
    expect(d.every((x) => !x.specific)).toBe(true);
    expect(d.map((x) => x.factor)).not.toContain('smoking');
  });

  it('marks the comparison level and ranks by spread', () => {
    const d = driversFor(bundle, 'stroke', 'female', levelOf);
    const activity = d.find((x) => x.factor === 'physicalActivity');
    expect(activity?.atReference).toBe(true);
    for (let i = 1; i < d.length; i++) expect(d[i - 1]!.spread).toBeGreaterThanOrEqual(d[i]!.spread);
  });

  it('only lists car and motorbike travel for traffic deaths', () => {
    expect(driversFor(bundle, 'transport', 'male', levelOf).map((x) => x.factor)).toEqual(expect.arrayContaining(['carTravel', 'motorbike']));
    expect(driversFor(bundle, 'ischaemicHeart', 'male', levelOf).map((x) => x.factor)).not.toContain('carTravel');
  });
});
