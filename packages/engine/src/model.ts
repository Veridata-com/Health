/**
 * Cause-specific life table with competing risks, adjusted per person by
 * relative risks and run many times with sampled inputs to give ranges.
 *
 *   mu_c^you(x) = mu_c^pop(x) * prod_f RR_cf(e_f) / RRbar_cf(x)
 *   RRbar_cf(x) = sum_k p_fk(x) * RR_cf(k)
 *   q(x) = 1 - exp(-sum_c mu_c(x)),  S(x+1) = S(x) (1 - q(x))
 *   e_a  = sum_{x >= a} (S(x) + S(x+1)) / 2
 */

import { createRng, hashString, logSd, pickWeighted, stableStringify } from './rng';
import type {
  AgeRange,
  BaselineTable,
  CauseResult,
  EvidenceBundle,
  Factor,
  FactorInput,
  ModelResult,
  Percentiles,
  PrevalenceBand,
  Profile,
  RiskRow,
  RunOptions,
} from './types';

export const DEFAULT_OPTIONS: RunOptions = { runs: 2000, maxAge: 110 };

const inRange = (age: number, r: AgeRange | undefined): boolean =>
  r === undefined || (age >= r.min && age <= r.max);

/** Linear interpolation over a sorted list of points; flat beyond the ends. */
export function interpolate(points: { x: number; y: number }[], x: number): number {
  const first = points[0];
  if (first === undefined) throw new Error('interpolate needs at least one point');
  if (x <= first.x) return first.y;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (x <= b.x) return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
  }
  return points[points.length - 1]!.y;
}

/** Percentile of a numeric array by linear interpolation between ranks. */
export function percentile(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (n === 0) throw new Error('percentile of an empty list');
  const rank = p * (n - 1);
  const lo = Math.floor(rank);
  const hi = Math.min(lo + 1, n - 1);
  const w = rank - lo;
  return (sorted[lo] as number) * (1 - w) + (sorted[hi] as number) * w;
}

export function summarize(values: ArrayLike<number>): Percentiles {
  const sorted = Float64Array.from(values as ArrayLike<number>).sort();
  return { p10: percentile(sorted, 0.1), p50: percentile(sorted, 0.5), p90: percentile(sorted, 0.9) };
}

/** Index of the level a measured value falls in. */
export function levelForValue(factor: Factor, value: number): string {
  const cuts = factor.cutpoints;
  if (!cuts) throw new Error(`Factor ${factor.id} has no cutpoints for a measured input`);
  let i = 0;
  while (i < cuts.length && value >= (cuts[i] as number)) i++;
  const level = factor.levels[i];
  if (level === undefined) throw new Error(`Factor ${factor.id} has fewer levels than cutpoints imply`);
  return level;
}

/**
 * Precomputed, run-independent structure for one factor and one cause:
 * the ages split into segments where the applicable risk rows and the
 * population prevalence stay the same.
 */
interface Segment {
  from: number;
  to: number;
  /** Risk row per level in this segment; levels without a row have RR 1. */
  rows: Map<string, RiskRow>;
  prevalence: Record<string, number>;
  /** Identifies the rows and prevalence, so equal segments share one computation per run. */
  key: string;
  /** ln RR and its standard deviation per level, precomputed. */
  logs: Map<string, { mu: number; sd: number }>;
  /** Prevalence as parallel arrays for the inner loop: share, ln RR, sd of ln RR. */
  prevShares: Float64Array;
  prevMu: Float64Array;
  prevSd: Float64Array;
  /** Slot in the per-run cache of ln RRbar. */
  barId: number;
}

interface FactorCause {
  causeIndex: number;
  segments: Segment[];
  /** Index into the run's normal draws for this factor and cause. */
  drawIndex: number;
}

interface PreparedFactor {
  factor: Factor;
  input: FactorInput;
  causes: FactorCause[];
  /** Log-scale multiplier from mediation, 1 when no mediator is in the profile. */
  mediationScale: number;
  /** Prevalence at the user's current age, for sampling an unsure input. */
  currentPrevalence: Record<string, number>;
  drawBase: number;
}

export interface Prepared {
  age: number;
  maxAge: number;
  causeIds: string[];
  /** Baseline cause rates, [ageOffset][cause]. */
  baseRates: Float64Array[];
  factors: PreparedFactor[];
  drawsPerRun: number;
  /** Number of distinct ln RRbar values a run computes. */
  barCount: number;
  seed: number;
  /** Spread of the whole-table multiplier, and the draw it uses (-1 when the table is official). */
  baselineLogSd: number;
  baselineDraw: number;
}

function prevalenceFor(factor: Factor, sex: Profile['sex'], age: number): PrevalenceBand {
  const band = factor.prevalence.find((b) => b.sex === sex && inRange(age, b.ages));
  if (!band) throw new Error(`No prevalence for ${factor.id}, ${sex}, age ${age}`);
  return band;
}

const appliesTo = (row: RiskRow, causeId: string, sex: Profile['sex']): boolean =>
  (row.cause === causeId || row.cause === '*') && (row.sex === undefined || row.sex === sex);

function rowsAt(factor: Factor, causeId: string, age: number, sex: Profile['sex']): Map<string, RiskRow> {
  const rows = new Map<string, RiskRow>();
  for (const row of factor.risks) {
    if (appliesTo(row, causeId, sex) && inRange(age, row.ages)) {
      if (rows.has(row.level)) {
        throw new Error(`Factor ${factor.id} has two risk rows for ${row.level}, ${causeId}, age ${age}`);
      }
      rows.set(row.level, row);
    }
  }
  return rows;
}

function segmentKey(rows: Map<string, RiskRow>, prev: PrevalenceBand): string {
  return `${[...rows.values()].map((r) => r.risk.sourceId + r.level + (r.ages?.min ?? '')).join('|')}#${prev.ages.min}`;
}

/** Build the run-independent structure for a profile. */
export function prepare(
  bundle: EvidenceBundle,
  baseline: BaselineTable,
  profile: Profile,
  options: RunOptions = DEFAULT_OPTIONS,
): Prepared {
  const { lifeTable, causeShares } = baseline;
  if (lifeTable.sex !== profile.sex || causeShares.sex !== profile.sex) {
    throw new Error('Baseline sex does not match the profile');
  }
  const age = Math.floor(profile.age);
  const maxAge = options.maxAge;
  const causeIds = bundle.causes.map((c) => c.id);

  const baseRates: Float64Array[] = [];
  for (let x = age; x <= maxAge; x++) {
    const m = lifeTable.mx[Math.min(x, lifeTable.mx.length - 1)];
    if (m === undefined) throw new Error('Life table is empty');
    const band = causeShares.bands.find((b) => inRange(x, b.ages));
    if (!band) throw new Error(`No cause shares for age ${x}`);
    const row = new Float64Array(causeIds.length);
    causeIds.forEach((id, i) => {
      row[i] = m * (band.shares[id] ?? 0);
    });
    baseRates.push(row);
  }

  const answered = new Set(
    Object.entries(profile.inputs)
      .filter(([, input]) => input.kind !== 'unsure')
      .map(([id]) => id),
  );

  const factors: PreparedFactor[] = [];
  const barIds = new Map<string, number>();
  let drawBase = 0;
  for (const factor of bundle.factors) {
    const input = profile.inputs[factor.id];
    // Factors the quiz did not ask about keep the population average: RR / RRbar = 1.
    const drawsForFactor = causeIds.length + 3;
    if (input === undefined) {
      drawBase += drawsForFactor;
      continue;
    }
    const causes: FactorCause[] = [];
    causeIds.forEach((causeId, causeIndex) => {
      if (!factor.risks.some((r) => appliesTo(r, causeId, profile.sex))) return;
      const segments: Segment[] = [];
      let lastKey = '';
      for (let x = age; x <= maxAge; x++) {
        const prev = prevalenceFor(factor, profile.sex, x);
        const rows = rowsAt(factor, causeId, x, profile.sex);
        const key = segmentKey(rows, prev);
        const last = segments[segments.length - 1];
        if (last && key === lastKey) {
          last.to = x;
        } else {
          const entries = Object.entries(prev.shares);
          const logs = new Map<string, { mu: number; sd: number }>();
          for (const [lvl, row] of rows) {
            logs.set(lvl, { mu: Math.log(row.risk.rr), sd: logSd(row.risk.low, row.risk.high, row.risk.ciLevel) });
          }
          segments.push({
            from: x,
            to: x,
            rows,
            prevalence: prev.shares,
            key,
            logs,
            prevShares: Float64Array.from(entries.map(([, share]) => share)),
            prevMu: Float64Array.from(entries.map(([lvl]) => logs.get(lvl)?.mu ?? 0)),
            prevSd: Float64Array.from(entries.map(([lvl]) => logs.get(lvl)?.sd ?? 0)),
            barId: -1,
          });
          lastKey = key;
        }
      }
      // An all-cause relative risk is one estimate, so every cause shares one draw for it.
      const allCause = factor.risks.every((r) => r.cause === '*');
      const drawIndex = allCause ? drawBase : drawBase + causeIndex;
      for (const seg of segments) {
        const id = `${drawIndex}|${seg.key}`;
        let n = barIds.get(id);
        if (n === undefined) {
          n = barIds.size;
          barIds.set(id, n);
        }
        seg.barId = n;
      }
      causes.push({ causeIndex, segments, drawIndex });
    });
    let mediationScale = 1;
    for (const m of factor.mediation ?? []) {
      if (answered.has(m.through)) mediationScale *= 1 - m.share;
    }
    factors.push({
      factor,
      input,
      causes,
      mediationScale,
      currentPrevalence: prevalenceFor(factor, profile.sex, age).shares,
      drawBase,
    });
    drawBase += drawsForFactor;
  }

  const seed = options.seed ?? (hashString(stableStringify(profile)) ^ hashString(bundle.version)) >>> 0;
  const baselineLogSd = lifeTable.logSd ?? 0;
  const baselineDraw = baselineLogSd > 0 ? drawBase++ : -1;
  return { age, maxAge, causeIds, baseRates, factors, drawsPerRun: drawBase, barCount: barIds.size, seed, baselineLogSd, baselineDraw };
}

/** Draw every random number one run needs, in a fixed order, so lever reruns pair exactly. */
export function drawRun(prepared: Prepared, run: number): { normals: Float64Array; uniforms: Float64Array } {
  const rng = createRng((prepared.seed ^ Math.imul(run + 1, 0x9e3779b1)) >>> 0);
  const normals = new Float64Array(prepared.drawsPerRun);
  const uniforms = new Float64Array(prepared.drawsPerRun);
  for (let i = 0; i < prepared.drawsPerRun; i++) {
    normals[i] = rng.normal();
    uniforms[i] = rng.next();
  }
  return { normals, uniforms };
}

/** A uniform number for one age band, derived from the run's draw so every cause sees the same band level. */
function bandUniform(u: number, fromAge: number): number {
  let h = (Math.floor(u * 4294967296) ^ Math.imul(fromAge + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The level the user is at in this run, given the run's draws. */
function sampleLevel(pf: PreparedFactor, input: FactorInput, normals: Float64Array, uniforms: Float64Array, nCauses: number): string {
  const { factor } = pf;
  const base = pf.drawBase + nCauses;
  switch (input.kind) {
    case 'level': {
      const err = input.neighbourError ?? 0;
      const u = uniforms[base] as number;
      if (err <= 0 || u >= err) return input.level;
      const i = factor.levels.indexOf(input.level);
      const down = factor.levels[i - 1];
      const up = factor.levels[i + 1];
      const goUp = (uniforms[base + 1] as number) < 0.5;
      return (goUp ? up ?? down : down ?? up) ?? input.level;
    }
    case 'measured':
      return levelForValue(factor, input.value + input.sd * (normals[base] as number));
    case 'unsure':
      return pickWeighted(pf.currentPrevalence, uniforms[base + 2] as number);
    case 'former':
      return input.level;
  }
}

interface RunOutput {
  remaining: number;
  survival: Float64Array;
  deaths: Float64Array;
  causeDeaths: Float64Array;
}

/** One life table run for a given set of inputs and draws. */
export function runOnce(
  prepared: Prepared,
  inputs: Map<string, FactorInput>,
  normals: Float64Array,
  uniforms: Float64Array,
): RunOutput {
  const { age, maxAge, causeIds, baseRates } = prepared;
  const nAges = maxAge - age + 1;
  const nCauses = causeIds.length;
  const logMult = new Float64Array(nAges * nCauses);
  const barCache = new Float64Array(prepared.barCount).fill(Number.NaN);

  for (const pf of prepared.factors) {
    const input = inputs.get(pf.factor.id) ?? pf.input;
    const level = sampleLevel(pf, input, normals, uniforms, nCauses);
    const decay = pf.factor.decay;
    const decaying = input.kind === 'former' && decay !== undefined && decay.fromLevel === input.formerLevel;
    const decayPoints = decaying ? decay.points.map((p) => ({ x: p.years, y: p.remaining })) : [];
    const causePoints = (cause: string) => {
      const own = decaying ? decay.byCause?.[cause] : undefined;
      return own ? own.map((p) => ({ x: p.years, y: p.remaining })) : decayPoints;
    };

    for (const fc of pf.causes) {
      const points = decaying ? causePoints(causeIds[fc.causeIndex] as string) : decayPoints;
      const z = normals[fc.drawIndex] as number;
      const scale = pf.mediationScale;
      const logOf = (l: { mu: number; sd: number } | undefined): number => (l ? (l.mu + z * l.sd) * scale : 0);
      for (const seg of fc.segments) {
        let logBar = barCache[seg.barId] as number;
        if (Number.isNaN(logBar)) {
          let sum = 0;
          for (let k = 0; k < seg.prevShares.length; k++) {
            sum += (seg.prevShares[k] as number) * Math.exp(((seg.prevMu[k] as number) + z * (seg.prevSd[k] as number)) * scale);
          }
          logBar = Math.log(sum);
          barCache[seg.barId] = logBar;
        }
        // "Not sure" redraws the level in each age band from that band's own population mix,
        // so the person tracks the population as it ages instead of keeping one guess for life.
        const segLevel = input.kind === 'unsure' ? pickWeighted(seg.prevalence, bandUniform(uniforms[pf.drawBase + nCauses + 2] as number, seg.from)) : level;
        const userLog = logOf(seg.logs.get(segLevel));
        if (!decaying) {
          const v = userLog - logBar;
          for (let x = seg.from; x <= seg.to; x++) {
            const k = (x - age) * nCauses + fc.causeIndex;
            logMult[k] = (logMult[k] as number) + v;
          }
        } else {
          const formerLog = logOf(seg.logs.get((input as { formerLevel: string }).formerLevel));
          const yearsSince = (input as { yearsSince: number }).yearsSince;
          for (let x = seg.from; x <= seg.to; x++) {
            const remaining = interpolate(points, yearsSince + (x - age));
            const v = userLog + remaining * (formerLog - userLog) - logBar;
            const k = (x - age) * nCauses + fc.causeIndex;
            logMult[k] = (logMult[k] as number) + v;
          }
        }
      }
    }
  }

  const survival = new Float64Array(nAges + 1);
  const deaths = new Float64Array(nAges);
  const causeDeaths = new Float64Array(nCauses);
  const causeRates = new Float64Array(nCauses);
  survival[0] = 1;
  let remaining = 0;
  const tableMult = prepared.baselineDraw >= 0 ? Math.exp(prepared.baselineLogSd * (normals[prepared.baselineDraw] as number)) : 1;
  for (let i = 0; i < nAges; i++) {
    const rates = baseRates[i] as Float64Array;
    let mu = 0;
    const off = i * nCauses;
    for (let c = 0; c < nCauses; c++) {
      const rate = (rates[c] as number) * tableMult * Math.exp(logMult[off + c] as number);
      causeRates[c] = rate;
      mu += rate;
    }
    const s = survival[i] as number;
    const q = i === nAges - 1 ? 1 : 1 - Math.exp(-mu);
    const d = s * q;
    deaths[i] = d;
    if (mu > 0) {
      for (let c = 0; c < nCauses; c++) {
        causeDeaths[c] = (causeDeaths[c] as number) + (d * (causeRates[c] as number)) / mu;
      }
    }
    survival[i + 1] = s - d;
    remaining += (s + (survival[i + 1] as number)) / 2;
  }
  return { remaining, survival, deaths, causeDeaths };
}

/** Run the full Monte Carlo for a profile. */
export function simulate(prepared: Prepared, runs: number, overrides: Map<string, FactorInput> = new Map()): ModelResult {
  const { age, maxAge, causeIds } = prepared;
  const nAges = maxAge - age + 1;
  const remaining = new Float64Array(runs);
  const survivalByAge: Float64Array[] = Array.from({ length: nAges + 1 }, () => new Float64Array(runs));
  const meanDeaths = new Float64Array(nAges);
  const causeByRun: Float64Array[] = causeIds.map(() => new Float64Array(runs));
  const sampledDeaths: number[] = [];

  for (let r = 0; r < runs; r++) {
    const { normals, uniforms } = drawRun(prepared, r);
    const out = runOnce(prepared, overrides, normals, uniforms);
    remaining[r] = out.remaining;
    for (let i = 0; i <= nAges; i++) (survivalByAge[i] as Float64Array)[r] = out.survival[i] as number;
    for (let i = 0; i < nAges; i++) meanDeaths[i] = (meanDeaths[i] as number) + (out.deaths[i] as number) / runs;
    causeIds.forEach((_, c) => {
      (causeByRun[c] as Float64Array)[r] = out.causeDeaths[c] as number;
    });
    // One age at death per run, drawn from that run's own distribution.
    const u = uniforms[0] as number;
    let acc = 0;
    let picked = maxAge;
    for (let i = 0; i < nAges; i++) {
      acc += out.deaths[i] as number;
      if (u < acc) {
        picked = age + i;
        break;
      }
    }
    sampledDeaths.push(picked);
  }

  const survival = [];
  let medianAgeAtDeath = maxAge;
  let foundMedian = false;
  for (let i = 0; i <= nAges && age + i <= maxAge; i++) {
    const col = survivalByAge[i] as Float64Array;
    const p = summarize(col);
    let mean = 0;
    for (let r = 0; r < runs; r++) mean += (col[r] as number) / runs;
    survival.push({ age: age + i, p10: p.p10, p50: p.p50, p90: p.p90, mean });
    if (!foundMedian && i > 0 && mean <= 0.5) {
      const prev = survival[i - 1]!.mean;
      medianAgeAtDeath = age + i - 1 + (prev - 0.5) / (prev - mean);
      foundMedian = true;
    }
  }

  const ageAtDeath = Array.from(meanDeaths, (share, i) => ({ age: age + i, share }));
  let acc = 0;
  let low = age;
  let high = maxAge;
  let lowSet = false;
  for (const { age: a, share } of ageAtDeath) {
    acc += share;
    if (!lowSet && acc >= 0.1) {
      low = a;
      lowSet = true;
    }
    if (acc >= 0.9) {
      high = a;
      break;
    }
  }

  const causes: CauseResult[] = causeIds
    .map((cause, c) => ({ cause, share: summarize(causeByRun[c] as Float64Array) }))
    .sort((a, b) => b.share.p50 - a.share.p50);

  const rem = summarize(remaining);
  return {
    lifeExpectancy: { p10: age + rem.p10, p50: age + rem.p50, p90: age + rem.p90 },
    remainingYears: rem,
    medianAgeAtDeath,
    survival,
    ageAtDeath,
    ageAtDeathMiddle80: { low, high },
    sampledDeaths,
    causes,
    perRun: remaining,
    runs,
    seed: prepared.seed,
  };
}

/** Life expectancy at an age straight from a life table, with no adjustment. */
export function tableLifeExpectancy(mx: number[], fromAge: number, maxAge = 110): number {
  let s = 1;
  let e = 0;
  for (let x = fromAge; x <= maxAge; x++) {
    const m = mx[Math.min(x, mx.length - 1)] as number;
    const q = x === maxAge ? 1 : 1 - Math.exp(-m);
    const next = s * (1 - q);
    e += (s + next) / 2;
    s = next;
  }
  return fromAge + e;
}
