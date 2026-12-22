/**
 * Shows what was newly earned, one moment at a time, whenever the user is
 * back on the tabs: a part of the app that just opened, a streak milestone,
 * a new level or a milestone tier.
 * Each is shown once; the record of what was shown is kept in settings, so
 * it survives restarts and backups.
 */
import { router, useSegments } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { UnlockCelebration } from '@/components/journey';
import { CelebrationModal } from '@/components/retention';
import { newlyUnlocked } from '@/journey/engine';
import type { FeatureId } from '@/journey/engine';
import { useJourney } from '@/journey/useJourney';
import { usePlus } from '@/plus/usePlus';
import type { TriggerEvent } from '@/plus/triggers';
import { useTriggers } from '@/plus/useTriggers';
import { refreshReminders, setStreakContext } from '@/reminders';
import { celebratedNow, pendingCelebrations, STREAK_MILESTONES } from '@/retention/engine';
import type { Celebration } from '@/retention/engine';
import { useRetention } from '@/retention/useRetention';
import { useTracking } from '@/tracking/TrackingProvider';

/** A moment in the queue: something earned, or a feature that just opened. */
type Moment = Celebration | { kind: 'unlock'; feature: FeatureId };

/** At most this many moments in a row; the rest are marked as seen. */
const MAX_IN_A_ROW = 3;

export function CelebrationHost() {
  const retention = useRetention();
  const journey = useJourney();
  const { isPlus } = usePlus();
  const { loaded, celebrated, setCelebrated } = useTracking();
  const segments = useSegments();
  const onTabs = segments[0] === '(tabs)';
  const [queue, setQueue] = useState<Moment[]>([]);
  // Plus moments: one after the 7-day streak or a promotion closes, else one on opening the app.
  const fire = useTriggers();
  const after = useRef<TriggerEvent | null>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (!loaded || !retention) return;
    const { state, badges } = retention;
    if (celebrated === null) {
      // Someone new starts from nothing so the first check-in is celebrated;
      // someone with history from before this feature starts from now.
      setCelebrated(state.xp === 0 ? { level: 1, streak: 0, badges: {}, journey: 1 } : { ...celebratedNow(state, badges), journey: journey.day });
      return;
    }
    // Someone from before the path has everything open already, so nothing is shown.
    if (celebrated.journey === undefined) {
      setCelebrated({ ...celebrated, journey: journey.day });
      return;
    }
    // A broken streak lets its milestones be celebrated again next time.
    const milestone = [...STREAK_MILESTONES].reverse().find((m) => state.streak >= m) ?? 0;
    if (celebrated.streak > milestone) {
      setCelebrated({ ...celebrated, streak: milestone });
      return;
    }
    if (queue.length > 0 || !onTabs) return;
    const unlocks: Moment[] = newlyUnlocked(celebrated.journey, journey.day, isPlus).map((feature) => ({ kind: 'unlock', feature }));
    const pending = [...unlocks, ...pendingCelebrations(state, badges, celebrated)];
    if (pending.length > 0) setQueue(pending.slice(0, MAX_IN_A_ROW));
    else if (!opened.current && fire({ kind: 'open' })) opened.current = true;
  }, [loaded, retention, journey.day, isPlus, celebrated, setCelebrated, queue.length, onTabs, fire]);

  // The streak reminder skips evenings that are already logged, so it is
  // scheduled again whenever today's state or the streak changes.
  const full = retention?.state.today.full ?? false;
  const streak = retention?.state.streak ?? 0;
  const today = retention?.state.today.day ?? null;
  const pauseEnd = retention?.state.activePause?.to ?? null;
  useEffect(() => {
    if (!today) return;
    setStreakContext({ today, doneToday: full, streak, pauseEnd });
    refreshReminders();
  }, [today, full, streak, pauseEnd]);

  const finish = () => {
    if (retention) setCelebrated({ ...celebratedNow(retention.state, retention.badges, celebrated), journey: Math.max(celebrated?.journey ?? 1, journey.day) });
  };
  const close = () => {
    const shown = queue[0];
    if (shown?.kind === 'streak' && shown.days === 7) after.current = { kind: 'celebrationClosed', celebration: 'streak7' };
    if (shown?.kind === 'league' && !after.current) after.current = { kind: 'celebrationClosed', celebration: 'league' };
    const rest = queue.slice(1);
    setQueue(rest);
    if (rest.length === 0) {
      finish();
      if (after.current && fire(after.current)) opened.current = true;
      after.current = null;
    }
  };
  const share = () => {
    setQueue([]);
    finish();
    router.push('/share-streak' as Href);
  };

  const item = onTabs ? (queue[0] ?? null) : null;
  if (item?.kind === 'unlock') return <UnlockCelebration feature={item.feature} onClose={close} />;
  return <CelebrationModal item={item} onClose={close} onShare={journey.unlocked('share') ? share : undefined} />;
}
