/**
 * VO2max values from several sources, combined by precision.
 *
 *   v = sum(v_i / s_i^2) / sum(1 / s_i^2),   s_v^2 = 1 / sum(1 / s_i^2)
 *
 * Each source class carries its own error from validation studies, and the
 * error grows with the months since the measurement.
 */

export type Vo2Source = 'lab' | 'field' | 'watch' | 'nonExercise';

export interface Vo2ErrorModel {
  /** Standard deviation of the measurement error, ml/kg/min, at the time of measurement. */
  sd: Record<Vo2Source, number>;
  /** Extra standard deviation per month since measurement, ml/kg/min. */
  driftPerMonth: number;
  sourceId: string;
}

export interface Vo2Measurement {
  value: number;
  source: Vo2Source;
  monthsAgo: number;
}

export function measurementSd(m: Vo2Measurement, model: Vo2ErrorModel): number {
  const base = model.sd[m.source];
  const drift = model.driftPerMonth * Math.max(0, m.monthsAgo);
  return Math.sqrt(base * base + drift * drift);
}

export function combineVo2(measurements: Vo2Measurement[], model: Vo2ErrorModel): { value: number; sd: number } {
  if (measurements.length === 0) throw new Error('combineVo2 needs at least one measurement');
  let num = 0;
  let den = 0;
  for (const m of measurements) {
    const sd = measurementSd(m, model);
    const w = 1 / (sd * sd);
    num += m.value * w;
    den += w;
  }
  return { value: num / den, sd: Math.sqrt(1 / den) };
}
