/**
 * Ranks for the screens, and the years each next rank is worth. The years
 * are paired model runs, the same calculation as the habit worths: the
 * model as it has you now against the same model with this marker at the
 * next rank's step. Ranks that change no model level have no years.
 */
import { MIN_LEVER_YEARS, prepare, simulate, stableStringify, summarize } from '@vitalic/engine';
import type { FactorInput, Percentiles } from '@vitalic/engine';
import { useEffect, useMemo, useState } from 'react';
import { bundles } from '@/data/registry';
import { baselineFor, FULL_RUNS, isCountry, MAX_AGE } from '@/model/run';
import type { Answers } from '@/quiz/definition';
import { alcoholLevel, fitnessInput, GRAMS_PER_DRINK, hasCore, IPAQ, toProfile } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { fruitVegLevel } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { trackedProfile } from '@/years/worth';
import { computeRanks, markersFor, ROOTED, SMOKE_FREE_ROOT, stepValue, TOP_STEP } from './engine';
import type { MarkerId, MarkerRank } from './engine';

/** The model input for a marker at a rank, or null when the rank has no input of its own. */
export function inputAt(marker: MarkerId, rank: number, a: Answers): [string, FactorInput] | null {
  if (marker === 'smoking') {
    return rank === ROOTED ? ['smoking', { kind: 'former', level: 'never', formerLevel: 'current', yearsSince: SMOKE_FREE_ROOT / 365.25 }] : null;
  }
  if (rank > TOP_STEP) return null;
  const v = stepValue(marker, rank, a);
  if (v === null) return null;
  switch (marker) {
    case 'sleep':
      return ['sleepDuration', { kind: 'measured', value: v, sd: 0 }];
    case 'movement':
      return ['physicalActivity', { kind: 'measured', value: v * IPAQ.moderate * 7, sd: 0 }];
    case 'fitness': {
      const input = fitnessInput(a, v);
      return input ? ['fitness', input] : null;
    }
    case 'diet':
      return ['fruitVeg', { kind: 'level', level: fruitVegLevel(v) }];
    case 'alcohol':
      return ['alcohol', { kind: 'level', level: alcoholLevel((v * GRAMS_PER_DRINK) / 7) }];
  }
}

const gainCache = new Map<string, Partial<Record<MarkerId, Percentiles>>>();

export interface RanksState {
  ready: boolean;
  ranks: MarkerRank[];
  /** Years the next rank is worth, per marker; missing when it changes nothing in the model. */
  gains: Partial<Record<MarkerId, Percentiles>>;
  gainsReady: boolean;
}

/** The ranks alone, cheap enough for any screen. */
export function useRankList(): MarkerRank[] | null {
  const { answers } = useQuiz();
  const { loaded, habits, checkIns, weeks, start, today } = useTracking();
  return useMemo(() => {
    if (!loaded || habits.length === 0) return null;
    return computeRanks({ answers, markers: markersFor(answers, habits), checkIns, weeks, start, today });
  }, [loaded, habits, answers, checkIns, weeks, start, today]);
}

export function useRanks(): RanksState {
  const { answers } = useQuiz();
  const { tracked } = useTracking();
  const ranks = useRankList();
  const country = isCountry(answers.country) ? answers.country : null;
  const targets = useMemo(
    () => (ranks ?? []).filter((r) => r.rank < ROOTED).map((r) => ({ marker: r.marker, input: inputAt(r.marker, r.rank + 1, answers) })),
    [ranks, answers],
  );
  const key = tracked && country && hasCore(answers) ? stableStringify({ answers, overrides: tracked.overrides, targets }) : null;
  const [gains, setGains] = useState<Partial<Record<MarkerId, Percentiles>> | null>(() => (key ? (gainCache.get(key) ?? null) : null));

  useEffect(() => {
    if (!key || !tracked || !country) return;
    const hit = gainCache.get(key);
    if (hit) {
      setGains(hit);
      return;
    }
    setGains(null);
    const timer = setTimeout(() => {
      const profile = trackedProfile(toProfile(answers), tracked.overrides);
      const prepared = prepare(bundles[country](), baselineFor(country, profile.sex), profile, { runs: FULL_RUNS, maxAge: MAX_AGE });
      const base = simulate(prepared, FULL_RUNS);
      const out: Partial<Record<MarkerId, Percentiles>> = {};
      for (const { marker, input } of targets) {
        if (!input || !prepared.factors.some((f) => f.factor.id === input[0])) continue;
        const after = simulate(prepared, FULL_RUNS, new Map([input]));
        const diff = new Float64Array(FULL_RUNS);
        for (let r = 0; r < FULL_RUNS; r++) diff[r] = (after.perRun[r] as number) - (base.perRun[r] as number);
        const g = summarize(diff);
        if (g.p50 >= MIN_LEVER_YEARS) out[marker] = g;
      }
      gainCache.set(key, out);
      setGains(out);
    }, 0);
    return () => clearTimeout(timer);
    // The key stands for answers, overrides and targets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { ready: ranks !== null, ranks: ranks ?? [], gains: gains ?? {}, gainsReady: gains !== null };
}
