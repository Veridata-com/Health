/**
 * Runs the engine with the data shipped in the app.
 */
import { estimate, levelForValue, prepare, rankLevers, runLever, simulate, stableStringify, summarize, tableLifeExpectancy } from '@vitalic/engine';
import type { BaselineTable, Estimate, FactorInput, LeverResult, ModelResult, Percentiles, ProgressEvent, Sex } from '@vitalic/engine';
import { baselines, bundles, COUNTRIES } from '@/data/registry';
import type { Country } from '@/data/registry';
import type { Answers } from '@/quiz/definition';
import { hasCore, toProfile } from '@/quiz/profile';

export const FULL_RUNS = 2000;
/** Fewer runs for the live bar during the quiz; the final result always uses FULL_RUNS. */
export const LIVE_RUNS = 300;
export const MAX_AGE = 110;

export function isCountry(c: unknown): c is Country {
  return typeof c === 'string' && (COUNTRIES as readonly string[]).includes(c);
}

export function baselineFor(country: Country, sex: Sex): BaselineTable {
  const f = baselines[country][sex]();
  return {
    lifeTable: { country, sex, year: f.lifeTable.year, mx: f.lifeTable.mx, officialE0: f.lifeTable.officialE0, sourceId: f.lifeTable.sourceId, logSd: f.lifeTable.logSd },
    causeShares: { country, sex, bands: f.causeShares.bands, sourceId: f.causeShares.sourceId },
  };
}

/** Quick estimate for the live bar, or null before age, sex and country are known. */
export function liveEstimate(answers: Answers): ModelResult | null {
  if (!hasCore(answers) || !isCountry(answers.country)) return null;
  const profile = toProfile(answers);
  const prepared = prepare(bundles[answers.country](), baselineFor(answers.country, profile.sex), profile, { runs: LIVE_RUNS, maxAge: MAX_AGE });
  return simulate(prepared, LIVE_RUNS);
}

/** The full run with levers, reporting each real step. */
export function fullEstimate(answers: Answers, onProgress?: (e: ProgressEvent) => void): Estimate {
  if (!hasCore(answers) || !isCountry(answers.country)) throw new Error('Age, sex and country are needed first');
  const profile = toProfile(answers);
  return estimate(bundles[answers.country](), baselineFor(answers.country, profile.sex), profile, { runs: FULL_RUNS, maxAge: MAX_AGE }, onProgress);
}

const cache = new Map<string, Estimate>();

/** A finished full estimate for these answers, if one was computed this session. */
export function cachedEstimate(answers: Answers): Estimate | null {
  return cache.get(stableStringify(answers)) ?? null;
}

/** Lets the screen draw between steps. */
const yieldToScreen = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * The same work as fullEstimate, split at each real step so the computing
 * screen can show the step as it finishes. The result is identical.
 */
export async function fullEstimateStepwise(
  answers: Answers,
  onProgress: (e: ProgressEvent) => void,
  onSimulated?: (result: ModelResult) => void,
): Promise<Estimate> {
  if (!hasCore(answers) || !isCountry(answers.country)) throw new Error('Age, sex and country are needed first');
  const profile = toProfile(answers);
  const bundle = bundles[answers.country]();
  const prepared = prepare(bundle, baselineFor(answers.country, profile.sex), profile, { runs: FULL_RUNS, maxAge: MAX_AGE });
  onProgress({ step: 'lifeTable', rows: prepared.baseRates.length });
  await yieldToScreen();
  onProgress({ step: 'factors', applied: prepared.factors.length, total: bundle.factors.length });
  await yieldToScreen();
  const result = simulate(prepared, FULL_RUNS);
  onProgress({ step: 'simulations', done: FULL_RUNS, total: FULL_RUNS });
  onSimulated?.(result);
  await yieldToScreen();
  const levers: LeverResult[] = [];
  let done = 0;
  for (const pf of prepared.factors) {
    const lever = runLever(prepared, FULL_RUNS, pf.factor.id, result);
    if (lever) levers.push(lever);
    done++;
    onProgress({ step: 'levers', done, total: prepared.factors.length });
    await yieldToScreen();
  }
  const out: Estimate = { result, levers: rankLevers(levers) };
  cache.set(stableStringify(answers), out);
  return out;
}

/** The full estimate for the results screen: from the cache, or computed now. */
export function resultsFor(answers: Answers): Estimate | null {
  if (!hasCore(answers) || !isCountry(answers.country)) return null;
  const hit = cachedEstimate(answers);
  if (hit) return hit;
  const out = fullEstimate(answers);
  cache.set(stableStringify(answers), out);
  return out;
}

/** Official life expectancy at this age for the country and sex, from the national life table. */
export function nationalAtAge(country: Country, sex: Sex, age: number): number {
  return tableLifeExpectancy(baselines[country][sex]().lifeTable.mx, age, MAX_AGE);
}

/** The level a factor sits at for these answers, or null when the answer was "not sure". */
export function userLevel(answers: Answers, factorId: string): string | null {
  if (!hasCore(answers) || !isCountry(answers.country)) return null;
  const input = toProfile(answers).inputs[factorId];
  const factor = bundles[answers.country]().factors.find((f) => f.id === factorId);
  if (!input || !factor) return null;
  if (input.kind === 'level' || input.kind === 'former') return input.level;
  if (input.kind === 'measured') return levelForValue(factor, input.value);
  return null;
}

/** Factors left out when unknown, so the habits they overlap with keep their own risks. */
export const OPTIONAL_FACTORS = ['fitness'];

const averageCache = new Map<string, ModelResult>();

/**
 * The average person of this age, sex and country: every habit at the
 * population mix. Uses the same engine and run count as the user's result.
 */
export function averageFor(country: Country, sex: Sex, age: number): ModelResult {
  const key = `${country}:${sex}:${age}`;
  const hit = averageCache.get(key);
  if (hit) return hit;
  const bundle = bundles[country]();
  // Optional factors stay out, as they do for users who skip them.
  const inputs = Object.fromEntries(bundle.factors.filter((f) => !OPTIONAL_FACTORS.includes(f.id)).map((f) => [f.id, { kind: 'unsure' as const }]));
  const prepared = prepare(bundle, baselineFor(country, sex), { age, sex, country, inputs }, { runs: FULL_RUNS, maxAge: MAX_AGE });
  const out = simulate(prepared, FULL_RUNS);
  averageCache.set(key, out);
  return out;
}

/** Runs the model with some habit inputs replaced, for the what-if screen. */
export function whatIf(answers: Answers, overrides: Record<string, FactorInput>, runs: number): ModelResult | null {
  if (!hasCore(answers) || !isCountry(answers.country)) return null;
  const base = toProfile(answers);
  const profile = { ...base, inputs: { ...base.inputs, ...overrides } };
  const prepared = prepare(bundles[answers.country](), baselineFor(answers.country, profile.sex), profile, { runs, maxAge: MAX_AGE });
  return simulate(prepared, runs);
}

export interface TrackedEstimate {
  result: ModelResult;
  /** Years gained against the quiz answers, as paired differences per run. */
  gain: Percentiles;
}

const trackedCache = new Map<string, TrackedEstimate>();

/**
 * The estimate with tracked habits in place of the quiz answers. Both runs
 * share the seed and run order, so run r of each is a pair and the range of
 * the gain is correct. With no tracked inputs the gain is exactly zero.
 */
export function trackedEstimate(answers: Answers, overrides: Record<string, FactorInput>): TrackedEstimate | null {
  const base = resultsFor(answers);
  if (!base || !isCountry(answers.country)) return null;
  const key = stableStringify({ answers, overrides });
  const hit = trackedCache.get(key);
  if (hit) return hit;
  const entries = Object.entries(overrides);
  let out: TrackedEstimate;
  if (entries.length === 0) {
    out = { result: base.result, gain: { p10: 0, p50: 0, p90: 0 } };
  } else {
    const profile = toProfile(answers);
    const prepared = prepare(bundles[answers.country](), baselineFor(answers.country, profile.sex), profile, { runs: FULL_RUNS, maxAge: MAX_AGE });
    const after = simulate(prepared, FULL_RUNS, new Map(entries));
    const gains = new Float64Array(FULL_RUNS);
    for (let r = 0; r < FULL_RUNS; r++) gains[r] = (after.perRun[r] as number) - (base.result.perRun[r] as number);
    out = { result: after, gain: summarize(gains) };
  }
  trackedCache.set(key, out);
  return out;
}

/** The evidence factor behind a model input, for targets and levels. */
export function factorOf(country: Country, factorId: string) {
  return bundles[country]().factors.find((f) => f.id === factorId);
}
