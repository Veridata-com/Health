/**
 * Nunio's needs for the whole app: how he looks right now, whether he needs a
 * rescue on this open, and the rescues done, kept in settings.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { now } from '@/dev/clock';
import { factorOf, isCountry } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { isPaused } from '@/retention/engine';
import { store } from '@/storage/db';
import { habit, meetsTarget } from '@/tracking/habits';
import type { CheckIn, HabitId } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { CHROMA, helpFor, lookFor, needsFor, parseOff, parseRescues, rescueDrops, rescueFor, withRescue } from './engine';
import type { CareInput, Look, Need, Rescue } from './engine';

interface CareState {
  ready: boolean;
  needs: Need[];
  look: Look;
  chroma: number;
  rescues: Rescue[];
  /** The habits a rescue should cover now, worked out at this moment. */
  rescueNow: () => HabitId[] | null;
  /** The habits to help with when asked from Home, or null. */
  helpNow: () => HabitId[] | null;
  /** Asks the rescue screen to open now; counts up on each ask. */
  asked: number;
  ask: () => void;
  /** Records a finished rescue and pays its Drops; returns the Drops paid. */
  finish: (needs: HabitId[]) => number;
  enabled: boolean;
  setEnabled: (on: boolean) => void;
  off: HabitId[];
  setOff: (off: HabitId[]) => void;
}

const Ctx = createContext<CareState | null>(null);

export function CareProvider({ children }: { children: ReactNode }) {
  const { answers } = useQuiz();
  const { loaded, habits, checkIns, today, start, pauses, addSpend } = useTracking();
  const [rescues, setRescues] = useState<Rescue[]>([]);
  const [off, setOffState] = useState<HabitId[]>([]);
  const [enabled, setEnabledState] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  // Ticks every minute so the look changes when a rescue's glow wears off.
  const [, setTick] = useState(0);

  useEffect(() => {
    Promise.all([store.getSetting('nunioCare'), store.getSetting('nunioCareOff'), store.getSetting('nunioCareOn')]).then(([r, o, on]) => {
      setRescues(parseRescues(r));
      setOffState(parseOff(o));
      setEnabledState(on !== '0');
      setSettingsLoaded(true);
    });
  }, [start]);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  const country = isCountry(answers.country) ? answers.country : null;
  const ready = loaded && settingsLoaded && country !== null && habits.length > 0;
  const meets = useCallback(
    (c: CheckIn) => (country ? meetsTarget(c.habit, c.value, factorOf(country, habit(c.habit).factor), answers) : false),
    [country, answers],
  );

  const inputAt = useCallback(
    (at: Date): CareInput => ({
      habits: habits.map((h) => ({ id: h.id, daily: h.daily })),
      checkIns,
      meets,
      today,
      now: at,
      start,
      off,
      enabled,
      paused: isPaused(pauses, today),
      rescues,
    }),
    [habits, checkIns, meets, today, start, off, enabled, pauses, rescues],
  );

  const input = inputAt(now());
  const needs = ready ? needsFor(input) : [];
  const look: Look = ready ? lookFor(input, needs) : 'normal';

  const rescueNow = useCallback(() => (ready ? rescueFor(inputAt(now())) : null), [ready, inputAt]);
  const helpNow = useCallback(() => (ready ? helpFor(inputAt(now())) : null), [ready, inputAt]);
  const [asked, setAsked] = useState(0);
  const ask = useCallback(() => setAsked((n) => n + 1), []);

  const finish = useCallback(
    (done: HabitId[]) => {
      const r: Rescue = { at: now().toISOString(), day: today, needs: done };
      setRescues((prev) => {
        const next = withRescue(prev, r);
        store.setSetting('nunioCare', JSON.stringify(next));
        return next;
      });
      const drops = rescueDrops(done.length);
      if (drops > 0) addSpend({ kind: 'care', day: today, cost: -drops });
      return drops;
    },
    [today, addSpend],
  );

  const setEnabled = useCallback((on: boolean) => {
    setEnabledState(on);
    store.setSetting('nunioCareOn', on ? '1' : '0');
  }, []);
  const setOff = useCallback((next: HabitId[]) => {
    setOffState(next);
    store.setSetting('nunioCareOff', JSON.stringify(next));
  }, []);

  const value = useMemo(
    () => ({ ready, needs, look, chroma: CHROMA[look], rescues, rescueNow, helpNow, asked, ask, finish, enabled, setEnabled, off, setOff }),
    [ready, needs, look, rescues, rescueNow, helpNow, asked, ask, finish, enabled, setEnabled, off, setOff],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCare(): CareState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCare needs a CareProvider');
  return c;
}
