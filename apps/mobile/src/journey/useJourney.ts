/**
 * The journey for the screens: today's journey day and what it opens,
 * worked out from the check-ins whenever they change. Where tracking does
 * not exist (the web results) nothing is locked. A Plus member has the
 * paid parts open from the start.
 */
import { useMemo } from 'react';
import { TRACKING } from '@/features';
import { usePlus } from '@/plus/usePlus';
import { useTracking } from '@/tracking/TrackingProvider';
import { checkInsToGo, isUnlocked, journeyDays, LAST_UNLOCK_DAY } from './engine';
import type { FeatureId } from './engine';

export interface Journey {
  loaded: boolean;
  day: number;
  /** Days that count for the journey, oldest first. */
  days: string[];
  /** Today already moved the day on, so the next step waits for tomorrow. */
  doneToday: boolean;
  unlocked: (feature: FeatureId) => boolean;
  toGo: (feature: FeatureId) => number;
}

export function useJourney(): Journey {
  const { loaded, checkIns, start, today, pauses } = useTracking();
  const { isPlus } = usePlus();
  return useMemo(() => {
    if (!TRACKING) return { loaded: true, day: LAST_UNLOCK_DAY, days: [], doneToday: false, unlocked: () => true, toGo: () => 0 };
    const days = journeyDays({ checkIns, start, today, pauses });
    const day = days.length + 1;
    return {
      loaded,
      day,
      days,
      doneToday: days.includes(today),
      unlocked: (f: FeatureId) => isUnlocked(f, day, isPlus),
      toGo: (f: FeatureId) => checkInsToGo(f, day, isPlus),
    };
  }, [loaded, checkIns, start, today, pauses, isPlus]);
}
