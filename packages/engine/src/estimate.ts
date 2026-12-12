/**
 * One call for the app: prepare, simulate, run levers, and report each real
 * step as it happens so the computing screen can show it live.
 */

import { runAllLevers } from './levers';
import type { LeverRanking } from './levers';
import { DEFAULT_OPTIONS, prepare, simulate } from './model';
import type { BaselineTable, EvidenceBundle, ModelResult, Profile, RunOptions } from './types';

export type ProgressEvent =
  | { step: 'lifeTable'; rows: number }
  | { step: 'factors'; applied: number; total: number }
  | { step: 'simulations'; done: number; total: number }
  | { step: 'levers'; done: number; total: number };

export interface Estimate {
  result: ModelResult;
  levers: LeverRanking;
}

export function estimate(
  bundle: EvidenceBundle,
  baseline: BaselineTable,
  profile: Profile,
  options: RunOptions = DEFAULT_OPTIONS,
  onProgress?: (e: ProgressEvent) => void,
): Estimate {
  const prepared = prepare(bundle, baseline, profile, options);
  onProgress?.({ step: 'lifeTable', rows: prepared.baseRates.length });
  onProgress?.({ step: 'factors', applied: prepared.factors.length, total: bundle.factors.length });
  const result = simulate(prepared, options.runs);
  onProgress?.({ step: 'simulations', done: options.runs, total: options.runs });
  const levers = runAllLevers(prepared, options.runs, result);
  onProgress?.({ step: 'levers', done: levers.ranked.length + levers.unranked.length, total: prepared.factors.length });
  return { result, levers };
}
