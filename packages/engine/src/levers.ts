/**
 * Levers: each changeable habit set to its evidence-table target, rerun on
 * the same random draws. Years gained are paired differences per run, so the
 * range of the gain is correct.
 */

import { simulate, summarize } from './model';
import type { Prepared } from './model';
import type { FactorInput, Grade, LeverResult, ModelResult } from './types';

/** The input a lever sets, or null when the user is already at the target. */
export function leverInput(prepared: Prepared, factorId: string): FactorInput | null {
  const pf = prepared.factors.find((f) => f.factor.id === factorId);
  if (!pf || !pf.factor.leverTarget) return null;
  const target = pf.factor.leverTarget.level;
  const input = pf.input;
  let current: string;
  switch (input.kind) {
    case 'unsure':
      // A habit the user is not sure about cannot be recommended as a change.
      return null;
    case 'former':
      return null;
    case 'level':
      current = input.level;
      break;
    case 'measured': {
      const cuts = pf.factor.cutpoints ?? [];
      let i = 0;
      while (i < cuts.length && input.value >= (cuts[i] as number)) i++;
      current = pf.factor.levels[i] ?? target;
      break;
    }
  }
  if (current === target) return null;
  const shift = pf.factor.leverTarget.shift;
  if (shift !== undefined) {
    // A step from where the user is: the measured value moves up and keeps its error,
    // so each run pairs the same measurement draw before and after.
    if (input.kind === 'measured') return { kind: 'measured', value: input.value + shift, sd: input.sd };
    const i = pf.factor.levels.indexOf(current);
    return { kind: 'level', level: pf.factor.levels[Math.min(i + 1, pf.factor.levels.indexOf(target))] ?? target };
  }
  const from = pf.factor.leverTarget.fromLevels;
  if (from && !from.includes(current)) return null;
  const decay = pf.factor.decay;
  if (decay && decay.fromLevel === current) {
    return { kind: 'former', level: target, formerLevel: current, yearsSince: 0 };
  }
  return { kind: 'level', level: target };
}

function currentLevel(input: FactorInput, prepared: Prepared, factorId: string): string {
  if (input.kind === 'level' || input.kind === 'former') return input.level;
  if (input.kind === 'measured') {
    const pf = prepared.factors.find((f) => f.factor.id === factorId)!;
    const cuts = pf.factor.cutpoints ?? [];
    let i = 0;
    while (i < cuts.length && input.value >= (cuts[i] as number)) i++;
    return pf.factor.levels[i] ?? '';
  }
  return '';
}

/** Run one lever with paired draws against the base result. */
export function runLever(prepared: Prepared, runs: number, factorId: string, before: ModelResult): LeverResult | null {
  const change = leverInput(prepared, factorId);
  const pf = prepared.factors.find((f) => f.factor.id === factorId);
  if (!change || !pf) return null;
  const overrides = new Map<string, FactorInput>([[factorId, change]]);
  // Same seed and run order as the base result, so run r of each is a pair.
  const after = simulate(prepared, runs, overrides);
  const gains = new Float64Array(runs);
  for (let r = 0; r < runs; r++) gains[r] = (after.perRun[r] as number) - (before.perRun[r] as number);
  const beforeShares = new Map(before.causes.map((c) => [c.cause, c.share.p50]));
  const causeChanges = after.causes
    .map((c) => ({ cause: c.cause, before: beforeShares.get(c.cause) ?? 0, after: c.share.p50 }))
    .filter((c) => Math.abs(c.after - c.before) > 1e-4)
    .sort((a, b) => a.after - a.before - (b.after - b.before));
  return {
    factor: factorId,
    fromLevel: currentLevel(pf.input, prepared, factorId),
    toLevel: currentLevel(change, prepared, factorId),
    grade: pf.factor.grade,
    yearsGained: summarize(gains),
    causeChanges,
    after,
  };
}

export interface LeverRanking {
  /** Grade A and B levers with a positive median gain, largest first. */
  ranked: LeverResult[];
  /** Grade C levers, modeled and shown with a label, never ranked. */
  unranked: LeverResult[];
}

const RANKED_GRADES: Grade[] = ['A', 'B'];

/** Gains below this would show as +0.0 years, so they are left out. */
export const MIN_LEVER_YEARS = 0.05;

export function rankLevers(levers: LeverResult[]): LeverRanking {
  const ranked = levers
    .filter((l) => RANKED_GRADES.includes(l.grade) && l.yearsGained.p50 >= MIN_LEVER_YEARS)
    .sort((a, b) => b.yearsGained.p50 - a.yearsGained.p50);
  const unranked = levers.filter((l) => !RANKED_GRADES.includes(l.grade));
  return { ranked, unranked };
}

/** Every lever available for this profile. */
export function runAllLevers(prepared: Prepared, runs: number, before: ModelResult): LeverRanking {
  const results: LeverResult[] = [];
  for (const pf of prepared.factors) {
    const lever = runLever(prepared, runs, pf.factor.id, before);
    if (lever) results.push(lever);
  }
  return rankLevers(results);
}
