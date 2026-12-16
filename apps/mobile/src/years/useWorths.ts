/**
 * The worth of each habit for the screens, worked out once per change of
 * answers or counted check-ins. It takes a few model runs, so it waits until
 * the screen has drawn, and every screen shares one cached result.
 */
import { prepare, stableStringify } from '@vitalic/engine';
import type { Percentiles } from '@vitalic/engine';
import { useEffect, useMemo, useState } from 'react';
import { bundles } from '@/data/registry';
import { baselineFor, FULL_RUNS, isCountry, MAX_AGE } from '@/model/run';
import { hasCore, toProfile } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { useTracking } from '@/tracking/TrackingProvider';
import { earnedSoFar, habitWorths, trackedProfile } from './worth';
import type { WorthContext, Worths } from './worth';

const cache = new Map<string, Worths>();

export interface WorthsState extends WorthContext {
  /** False until the worths are worked out; show no chip meanwhile. */
  ready: boolean;
  /** Years gained since the start, or null before the first snapshot. */
  earned: Percentiles | null;
}

export function useWorths(): WorthsState {
  const { answers } = useQuiz();
  const { tracked, habits, snapshots } = useTracking();
  const country = isCountry(answers.country) ? answers.country : null;
  const ids = useMemo(() => habits.map((h) => h.id), [habits]);
  const key = tracked && country && hasCore(answers) ? stableStringify({ answers, overrides: tracked.overrides, ids }) : null;
  const [worths, setWorths] = useState<Worths | null>(() => (key ? (cache.get(key) ?? null) : null));

  useEffect(() => {
    if (!key || !tracked || !country) return;
    const hit = cache.get(key);
    if (hit) {
      setWorths(hit);
      return;
    }
    setWorths(null);
    const timer = setTimeout(() => {
      // Another screen may have worked it out while this one waited.
      let out = cache.get(key);
      if (!out) {
        const profile = trackedProfile(toProfile(answers), tracked.overrides);
        const prepared = prepare(bundles[country](), baselineFor(country, profile.sex), profile, { runs: FULL_RUNS, maxAge: MAX_AGE });
        out = habitWorths(prepared, FULL_RUNS, ids);
        cache.set(key, out);
      }
      setWorths(out);
    }, 0);
    return () => clearTimeout(timer);
    // The key stands for answers, overrides and habits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const daily = useMemo(() => habits.filter((h) => h.daily).map((h) => h.id), [habits]);
  const earned = useMemo(() => earnedSoFar(snapshots), [snapshots]);
  return useMemo(() => ({ worths: worths ?? {}, daily, ready: worths !== null, earned }), [worths, daily, earned]);
}
