/**
 * The retention state for the screens: streak, points, quests and
 * milestones, worked out from the check-ins whenever they change.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { exploreOpenOn, journeyDays } from '@/journey/engine';
import { factorOf, isCountry } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { habit, meetsTarget } from '@/tracking/habits';
import type { CheckIn } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { badgesFor, computeRetention } from './engine';
import type { ActionId, BadgeState, RetentionState } from './engine';

export interface Retention {
  state: RetentionState;
  badges: BadgeState[];
}

export function useRetention(): Retention | null {
  const { answers } = useQuiz();
  const { loaded, checkIns, habits, activity, start, today, pauses, dailyHistory } = useTracking();
  const country = isCountry(answers.country) ? answers.country : null;
  return useMemo(() => {
    if (!loaded || !country || habits.length === 0) return null;
    const meets = (c: CheckIn) => meetsTarget(c.habit, c.value, factorOf(country, habit(c.habit).factor), answers);
    const daily = habits.filter((h) => h.daily).map((h) => h.id);
    const occasional = habits.filter((h) => !h.daily).map((h) => h.id);
    // Explore quests only send people to pages the path has opened.
    const days = journeyDays({ checkIns, start, today, pauses });
    const exploreOn = (day: string) => exploreOpenOn(days, day);
    const state = computeRetention({ checkIns, daily, dailyHistory, occasional, meets, activity, pauses, start, today, exploreOn });
    const smoker = habits.some((h) => h.id === 'smokeFree');
    return { state, badges: badgesFor(state.stats, smoker) };
  }, [loaded, country, habits, checkIns, activity, start, today, answers, pauses, dailyHistory]);
}

/** Records that this page was opened, for the explore quests. */
export function useMarkVisit(action: ActionId): void {
  const { mark, habits } = useTracking();
  const ready = habits.length > 0;
  useFocusEffect(
    useCallback(() => {
      if (ready) mark(action);
    }, [ready, mark, action]),
  );
}
