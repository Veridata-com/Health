/**
 * What a task is worth in years, straight from the model. Nothing here is a
 * rule of thumb: each number is a paired difference of model runs, the same
 * calculation the lever pages use.
 *
 * A habit has one of two framings:
 * - reach: the user is not at the target yet. The worth is the lever gain
 *   (`runLever`) from where the model has them now (the quiz answers, with
 *   check-ins in place once they count) to the habit's lever target, kept up
 *   for life.
 * - keep: the user is at or past the target, so there is nothing to gain by
 *   moving. The worth is what keeping it is worth compared with the
 *   population mix for their age and sex (the model's "not sure" input, the
 *   same comparison as the average person on the result screen).
 * A worth under MIN_LEVER_YEARS would print as +0.0, so it is left out.
 */
import { MIN_LEVER_YEARS, runLever, simulate, summarize } from '@vitalic/engine';
import type { FactorInput, ModelResult, Percentiles, Prepared, Profile } from '@vitalic/engine';
import type { Quest } from '../retention/engine';
import type { HabitId } from '../tracking/habits';
import { habit } from '../tracking/habits';
import type { Snapshot } from '../storage/types';

export interface Worth extends Percentiles {
  kind: 'reach' | 'keep';
}

export type Worths = Partial<Record<HabitId, Worth>>;

export interface WorthContext {
  worths: Worths;
  /** The daily habits, for quests that count any of them. */
  daily: HabitId[];
}

/** The quiz profile with the inputs the check-ins replace. */
export function trackedProfile(profile: Profile, overrides: Record<string, FactorInput>): Profile {
  return { ...profile, inputs: { ...profile.inputs, ...overrides } };
}

/** Paired gain of the base over a run with one input replaced: base minus other. */
function pairedGain(prepared: Prepared, runs: number, base: ModelResult, factorId: string, other: FactorInput): Percentiles {
  const after = simulate(prepared, runs, new Map([[factorId, other]]));
  const gains = new Float64Array(runs);
  for (let r = 0; r < runs; r++) gains[r] = (base.perRun[r] as number) - (after.perRun[r] as number);
  return summarize(gains);
}

/** The worth of one habit for a prepared (tracked) profile and its base run. */
export function habitWorth(prepared: Prepared, runs: number, base: ModelResult, id: HabitId): Worth | null {
  const factorId = habit(id).factor;
  const pf = prepared.factors.find((f) => f.factor.id === factorId);
  if (!pf || pf.input.kind === 'unsure') return null;
  const lever = runLever(prepared, runs, factorId, base);
  if (lever && lever.yearsGained.p50 >= MIN_LEVER_YEARS) return { kind: 'reach', ...lever.yearsGained };
  // No gain from moving: at the target, or past it where the lever would be a step back.
  const keep = pairedGain(prepared, runs, base, factorId, { kind: 'unsure' });
  return keep.p50 >= MIN_LEVER_YEARS ? { kind: 'keep', ...keep } : null;
}

/** The worth of each habit, for one prepared profile. */
export function habitWorths(prepared: Prepared, runs: number, ids: HabitId[]): Worths {
  const base = simulate(prepared, runs);
  const out: Worths = {};
  for (const id of ids) {
    const w = habitWorth(prepared, runs, base, id);
    if (w) out[id] = w;
  }
  return out;
}

export function worthForHabit(id: HabitId, ctx: WorthContext): Worth | null {
  return ctx.worths[id] ?? null;
}

/**
 * The worth of a quest. Only quests about one habit's target have one:
 * target, morningSleep (sleep) and weighIn (weight). twoTargets lets the user
 * pick any two habits, and gains do not add up in the model (risks multiply
 * and causes compete), so it shows the larger single habit it can include.
 * logAll, perfect and explore are about showing up, not a habit change: null.
 */
export function worthForQuest(q: Pick<Quest, 'kind' | 'habit'>, ctx: WorthContext): Worth | null {
  switch (q.kind) {
    case 'target':
      return q.habit ? worthForHabit(q.habit, ctx) : null;
    case 'morningSleep':
      return worthForHabit('sleep', ctx);
    case 'weighIn':
      return worthForHabit('weight', ctx);
    case 'twoTargets': {
      const all = ctx.daily.map((h) => worthForHabit(h, ctx)).filter((w): w is Worth => w !== null);
      return all.reduce<Worth | null>((best, w) => (best === null || w.p50 > best.p50 ? w : best), null);
    }
    case 'logAll':
    case 'perfect':
    case 'explore':
      return null;
  }
}

/** Years gained since the start, from the latest snapshot, or null before the first one. */
export function earnedSoFar(snapshots: Snapshot[]): Percentiles | null {
  const last = snapshots.reduce<Snapshot | null>((a, s) => (a === null || s.day > a.day ? s : a), null);
  return last ? last.gain : null;
}
