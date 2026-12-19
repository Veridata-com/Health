/**
 * Applies the trigger rules (triggers.ts) to the app: reads and records
 * what was shown in the `plusMoments` setting, and opens the Plus page
 * with the trigger's own headline.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { useJourney } from '@/journey/useJourney';
import { store } from '@/storage/db';
import { useTracking } from '@/tracking/TrackingProvider';
import { useWorths } from '@/years';
import { openPaywall } from './paywall';
import { usePlus } from './usePlus';
import { NO_MOMENTS, parseMoments, pickTrigger, withResultSeen, withShown } from './triggers';
import type { PlusMoments, TriggerEvent, TriggerId } from './triggers';

let moments: PlusMoments = NO_MOMENTS;
let loaded = false;
let fetched = false;
const listeners = new Set<() => void>();

function load(): void {
  if (loaded) return;
  loaded = true;
  store.getSetting('plusMoments').then((raw) => {
    moments = parseMoments(raw);
    fetched = true;
    listeners.forEach((l) => l());
  });
}

function save(next: PlusMoments): void {
  moments = next;
  store.setSetting('plusMoments', JSON.stringify(next));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  load();
  return () => {
    listeners.delete(l);
  };
}

/** What was shown, for the screens. */
export function usePlusMoments(): PlusMoments {
  return useSyncExternalStore(
    subscribe,
    () => moments,
    () => moments,
  );
}

export function triggerHeadline(id: TriggerId, worthCount: number): string {
  if (id === 'fiveDays') return worthCount === 1 ? t('plus.triggers.fiveDaysOne') : t('plus.triggers.fiveDays', { count: worthCount });
  return t(`plus.triggers.${id}` as StringKey);
}

/** Records that the full free result was seen, so automatic Plus pages may follow. */
export function useMarkResultSeen(ready: boolean): void {
  const { today } = useTracking();
  const current = usePlusMoments();
  useEffect(() => {
    if (ready && fetched && !current.resultSeen) save(withResultSeen(current, today));
  }, [ready, current, today]);
}

/** Closes the soft Plus card at the end of the result. */
export function closeResultCard(today: string): void {
  save({ ...moments, cardClosed: today });
}

/** Fires an event; opens the Plus page if a trigger applies. Returns whether it did. */
export function useTriggers(): (event: TriggerEvent) => boolean {
  const { isPlus, loading } = usePlus();
  const { today, checkIns, snapshots } = useTracking();
  const journey = useJourney();
  const { worths, ready } = useWorths();
  const current = usePlusMoments();
  const worthCount = Object.keys(worths).length;
  const loggedDays = useMemo(() => new Set(checkIns.map((c) => c.day)).size, [checkIns]);
  const trendReady = journey.unlocked('trends') && snapshots.length >= 2;
  return useCallback(
    (event: TriggerEvent) => {
      // Until Plus and the worths are known, nothing fires.
      if (loading || !ready || !fetched) return false;
      const id = pickTrigger(event, { isPlus, today, moments: current, loggedDays, trendReady, worthCount });
      if (!id) return false;
      save(withShown(current, id, today));
      openPaywall({ source: `trigger:${id}`, headline: triggerHeadline(id, worthCount) });
      return true;
    },
    [loading, ready, isPlus, today, current, loggedDays, trendReady, worthCount],
  );
}
