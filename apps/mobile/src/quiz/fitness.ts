/**
 * Fitness (VO2max) against the average for the same age and sex, in METs
 * (1 MET = 3.5 ml/kg/min, Kodama 2009). The averages come from the HUNT 3
 * Fitness Study (evidence row fit-norm-hunt) and the watch error from
 * packages/evidence/vo2max-accuracy.csv; build-bundle.mjs writes both into
 * fitness-norms.json.
 */
import norms from '@vitalic/evidence/bundles/fitness-norms.json';

export type FitnessSource = 'watch' | 'lab';

/** ml/kg/min in one MET. */
export const MET_ML = norms.metMl;
/** One standard deviation of watch error, ml/kg/min. */
export const WATCH_SD = norms.watch.sd;
export const WATCH_LINK = norms.watch.link;
/** Group bounds in METs from the average, as the bundle uses them. */
export const FITNESS_CUTS = norms.cuts;
/** The quiz and check-in range, ml/kg/min. */
export const VO2_MIN = 15;
export const VO2_MAX = 80;

/** Average VO2max and its spread at this age, ml/kg/min. Ages outside 18 to 110 use the nearest. */
export function fitnessNorm(age: number, sex: 'female' | 'male'): { mean: number; sd: number } {
  const rows = norms[sex];
  const a = Math.max(rows[0]!.age, Math.min(rows[rows.length - 1]!.age, Math.round(age)));
  const row = rows.find((r) => r.age === a) ?? rows[0]!;
  return { mean: row.mean, sd: row.sd };
}

/** METs above (positive) or below (negative) the average for this age and sex. */
export function relativeMets(vo2: number, age: number, sex: 'female' | 'male'): number {
  return (vo2 - fitnessNorm(age, sex).mean) / MET_ML;
}

/** Measurement error in METs: watch readings carry the watch error, lab tests none. */
export function fitnessSd(source: FitnessSource): number {
  return source === 'watch' ? WATCH_SD / MET_ML : 0;
}
