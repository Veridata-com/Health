/**
 * Check-ins for the whole app. Each change re-scores the estimate with the
 * rolling averages and saves the day's point for the history chart, with the
 * check-ins behind it.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';
import { isCountry, trackedEstimate } from '@/model/run';
import type { TrackedEstimate } from '@/model/run';
import { visibleQuestions } from '@/quiz/definition';
import { hasCore } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { store } from '@/storage/db';
import type { Snapshot } from '@/storage/types';
import { dayKey, habitsFor, trackedInputs } from './habits';
import type { CheckIn, Habit, HabitId, Tracked } from './habits';

interface TrackingState {
  loaded: boolean;
  today: string;
  checkIns: CheckIn[];
  snapshots: Snapshot[];
  /** The day tracking started, or null before the first visit to Today. */
  start: string | null;
  habits: Habit[];
  tracked: Tracked | null;
  log: (habit: HabitId, value: number, day?: string) => void;
  clear: (habit: HabitId, day: string) => void;
  /** Reads everything again from the store, after a restore. */
  reload: () => Promise<void>;
  /** Forgets everything in memory only, after the store was wiped. */
  forget: () => void;
  recordSnapshot: (snapshot: Snapshot) => void;
}

const Ctx = createContext<TrackingState | null>(null);

export function TrackingProvider({ children }: { children: ReactNode }) {
  const { answers, loaded: quizLoaded } = useQuiz();
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [start, setStart] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(() => dayKey(new Date()));

  const reload = useCallback(async () => {
    const [c, s, st] = await Promise.all([store.loadCheckIns(), store.loadSnapshots(), store.getSetting('trackingStart')]);
    setCheckIns(c);
    setSnapshots(s);
    setStart(st);
    setLoaded(true);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // The day rolls over while the app is open or when it comes back.
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()));
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    const timer = setInterval(check, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  // Tracking needs the finished quiz, so nothing runs while it is being answered.
  const ready = quizLoaded && hasCore(answers) && isCountry(answers.country) && visibleQuestions(answers).every((q) => answers[q.id] !== undefined);
  const habits = useMemo(() => (ready ? habitsFor(answers) : []), [ready, answers]);
  const tracked = useMemo(() => (ready ? trackedInputs(answers, checkIns, today) : null), [ready, answers, checkIns, today]);

  // Tracking starts the first time the finished quiz reaches the app.
  useEffect(() => {
    if (!loaded || !ready || start) return;
    setStart(today);
    store.setSetting('trackingStart', today);
  }, [loaded, ready, start, today]);

  const recordSnapshot = useCallback((snapshot: Snapshot) => {
    setSnapshots((prev) => {
      const same = prev.find((p) => p.day === snapshot.day);
      if (same && JSON.stringify(same) === JSON.stringify(snapshot)) return prev;
      store.saveSnapshot(snapshot);
      return [...prev.filter((p) => p.day !== snapshot.day), snapshot].sort((a, b) => a.day.localeCompare(b.day));
    });
  }, []);

  const log = useCallback(
    (habit: HabitId, value: number, day?: string) => {
      const c: CheckIn = { day: day ?? today, habit, value, at: new Date().toISOString() };
      store.saveCheckIn(c);
      setCheckIns((prev) => [...prev.filter((x) => !(x.day === c.day && x.habit === habit)), c].sort((a, b) => a.day.localeCompare(b.day)));
    },
    [today],
  );

  const clear = useCallback((habit: HabitId, day: string) => {
    store.deleteCheckIn(day, habit);
    setCheckIns((prev) => prev.filter((x) => !(x.day === day && x.habit === habit)));
  }, []);

  const forget = useCallback(() => {
    setCheckIns([]);
    setSnapshots([]);
    setStart(null);
  }, []);

  const value = useMemo(
    () => ({ loaded, today, checkIns, snapshots, start, habits, tracked, log, clear, reload, forget, recordSnapshot }),
    [loaded, today, checkIns, snapshots, start, habits, tracked, log, clear, reload, forget, recordSnapshot],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTracking(): TrackingState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTracking needs a TrackingProvider');
  return v;
}

/**
 * The estimate with the tracked habits applied. Screens that show it call
 * this, so the model only runs once the results exist. The day's point for
 * the history is saved with the check-ins behind it.
 */
export function useTrackedEstimate(): TrackedEstimate | null {
  const { answers } = useQuiz();
  const { loaded, tracked, start, today, recordSnapshot } = useTracking();
  const estimate = useMemo(() => (tracked ? trackedEstimate(answers, tracked.overrides) : null), [answers, tracked]);
  useEffect(() => {
    if (!loaded || !estimate || !tracked || !start) return;
    recordSnapshot({
      day: today,
      lifeExpectancy: estimate.result.lifeExpectancy,
      gain: estimate.gain,
      basis: tracked.status.map((s) => ({ habit: s.habit, days: s.days, mean: s.mean, counts: s.counts })),
    });
  }, [loaded, estimate, tracked, start, today, recordSnapshot]);
  return estimate;
}
