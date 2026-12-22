/**
 * The life expectancy model, run on the server with the same engine, data
 * and quiz mapping as the app. Answers are used for this one calculation and
 * are never stored.
 */
import { createHash } from 'node:crypto';
import type { Estimate } from '@vitalic/engine';
import { stableStringify } from '@vitalic/engine';
import { fullEstimate, isCountry, nationalAtAge } from '@/model/run';
import type { Answers } from '@/quiz/definition';
import { QUESTIONS, visibleQuestions } from '@/quiz/definition';
import { hasCore } from '@/quiz/profile';

export type { Answers };

/** Keeps only known question ids with values in range, so nothing else reaches the model. */
export function cleanAnswers(raw: unknown): Answers | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  const out: Answers = {};
  for (const q of QUESTIONS) {
    const v = input[q.id];
    if (v === undefined) continue;
    if (v === 'unsure') {
      if (q.allowUnsure) out[q.id] = 'unsure';
      continue;
    }
    if (q.kind === 'number') {
      if (typeof v === 'number' && Number.isFinite(v) && v >= q.min && v <= q.max) out[q.id] = v;
    } else if (typeof v === 'string' && q.options.some((o) => o.value === v)) {
      out[q.id] = v;
    }
  }
  // Drop answers to follow-up questions that no longer apply.
  const visible = new Set(visibleQuestions(out).map((q) => q.id));
  for (const id of Object.keys(out)) if (!visible.has(id)) delete out[id];
  if (!hasCore(out) || !isCountry(out.country)) return null;
  return out;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
// Gains keep four decimals: the page turns small ones into days, and coarser
// rounding would put many people on the same day count.
const round2 = (n: number) => Math.round(n * 10000) / 10000;

export interface FreeResult {
  age: number;
  sex: 'female' | 'male';
  country: string;
  lifeExpectancy: { p10: number; p50: number; p90: number };
  national: number;
  /** A sample of ages at death, one per run, for the reveal animation. */
  deaths: number[];
  teaser: {
    /** Years the single best change adds, median. 0 when already on target. */
    topGain: number;
    /** Changes the model found for these answers. */
    changes: number;
    /** Causes of death in the breakdown. */
    causes: number;
    /** Median years of the top changes, largest first, without their names. */
    gains: number[];
    /** Lifetime chance of the top causes, largest first, without their names. */
    causeShares: number[];
  };
}

export interface PaidResult {
  levers: { factor: string; from: string; to: string; grade: string; gain: { p10: number; p50: number; p90: number } }[];
  causes: { cause: string; p10: number; p50: number; p90: number }[];
}

export function compute(answers: Answers): { free: FreeResult; paid: PaidResult; estimate: Estimate } {
  const estimate = fullEstimate(answers);
  const { result, levers } = estimate;
  const age = answers.age as number;
  const sex = answers.sex as 'female' | 'male';
  const country = answers.country as Parameters<typeof nationalAtAge>[0];
  const ranked = levers.ranked;
  // Named causes first, largest first; the catch-all group goes last.
  const causes = [...result.causes].filter((c) => c.cause !== 'all').sort((a, b) => (a.cause === 'other' ? 1 : b.cause === 'other' ? -1 : b.share.p50 - a.share.p50));
  const free: FreeResult = {
    age,
    sex,
    country,
    lifeExpectancy: { p10: round1(result.lifeExpectancy.p10), p50: round1(result.lifeExpectancy.p50), p90: round1(result.lifeExpectancy.p90) },
    national: round1(nationalAtAge(country, sex, age)),
    deaths: result.sampledDeaths.slice(0, 600).map((d) => Math.round(d * 10) / 10),
    teaser: {
      topGain: ranked.length ? round2(Math.max(0, ranked[0]!.yearsGained.p50)) : 0,
      changes: ranked.length,
      causes: causes.filter((c) => c.share.p50 >= 0.005).length,
      gains: ranked.slice(0, 5).map((l) => round2(l.yearsGained.p50)),
      causeShares: causes.slice(0, 5).map((c) => Math.round(c.share.p50 * 1000) / 10),
    },
  };
  const paid: PaidResult = {
    levers: ranked.map((l) => ({
      factor: l.factor,
      from: l.fromLevel,
      to: l.toLevel,
      grade: l.grade,
      gain: { p10: round2(l.yearsGained.p10), p50: round2(l.yearsGained.p50), p90: round2(l.yearsGained.p90) },
    })),
    causes: causes.map((c) => ({ cause: c.cause, p10: c.share.p10, p50: c.share.p50, p90: c.share.p90 })),
  };
  return { free, paid, estimate };
}

/** Ties a payment to one set of answers without storing them. */
export function answersHash(answers: Answers): string {
  return createHash('sha256').update(stableStringify(answers)).digest('hex').slice(0, 32);
}
