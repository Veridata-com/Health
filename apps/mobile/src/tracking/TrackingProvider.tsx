/**
 * Check-ins for the whole app. Each change re-scores the estimate with the
 * rolling averages and saves the day's point for the history chart, with the
 * check-ins behind it.
 */
import { now, onClockChange } from '@/dev/clock';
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
import { parseRepairs, parseSpends } from '@/retention/drops';
import type { Repair, Spend } from '@/retention/drops';
import { withAction, withDailySet } from '@/retention/engine';
import { estimateDayFor } from '@/plus/rescore';
import { usePlus } from '@/plus/usePlus';
import type { ActionId, Activity, Celebrated, DailySet, Pause } from '@/retention/engine';
import type { TaskTick, WeekEntry } from '@/ranks/engine';
import { taskComplete } from '@/ranks/tasks';
import type { TaskDays } from '@/ranks/tasks';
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
  /** Pages opened per day, for the explore quests. */
  activity: Activity;
  /** Records that a page was opened today. */
  mark: (action: ActionId) => void;
  /** What was already celebrated, or null before the first visit. */
  celebrated: Celebrated | null;
  setCelebrated: (c: Celebrated) => void;
  /** Streak pauses for illness or travel. */
  pauses: Pause[];
  setPauses: (p: Pause[]) => void;
  /** When the set of daily habits changed. */
  dailyHistory: DailySet[];
  /** Drops spent, oldest first. */
  spends: Spend[];
  addSpend: (s: Spend) => void;
  /** Plus streak repairs used. */
  repairs: Repair[];
  addRepair: (r: Repair) => void;
  /** Weekly check-ins for substances. */
  weeks: WeekEntry[];
  saveWeek: (e: Omit<WeekEntry, 'day'>) => void;
  /** Rank tasks ticked off. */
  ticks: TaskTick[];
  /** Finishes a task, with its proof photo for photo tasks. */
  tick: (id: string, photo?: string) => void;
  /** Days each check-in task was answered yes. */
  taskDays: TaskDays;
  /** Records today's answer to a check-in task, and finishes it once it has its days. */
  answerTask: (id: string, day: string, yes: boolean) => void;
}

const Ctx = createContext<TrackingState | null>(null);

export function TrackingProvider({ children }: { children: ReactNode }) {
  const { answers, loaded: quizLoaded } = useQuiz();
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [start, setStart] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(() => dayKey(now()));
  const [activity, setActivity] = useState<Activity>({});
  const [celebrated, setCelebratedState] = useState<Celebrated | null>(null);
  const [pauses, setPausesState] = useState<Pause[]>([]);
  const [dailyHistory, setDailyHistory] = useState<DailySet[]>([]);
  const [spends, setSpends] = useState<Spend[]>([]);
  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [weeks, setWeeks] = useState<WeekEntry[]>([]);
  const [ticks, setTicks] = useState<TaskTick[]>([]);
  const [taskDays, setTaskDays] = useState<TaskDays>({});

  const reload = useCallback(async () => {
    const [c, s, st, act, cel, pa, dh, sp, rp, wk, tk, td] = await Promise.all([
      store.loadCheckIns(),
      store.loadSnapshots(),
      store.getSetting('trackingStart'),
      store.getSetting('activity'),
      store.getSetting('celebrated'),
      store.getSetting('pauses'),
      store.getSetting('dailyHistory'),
      store.getSetting('dropsSpent'),
      store.getSetting('streakRepairs'),
      store.getSetting('weeklyCheckIns'),
      store.getSetting('rankTasks'),
      store.getSetting('taskDays'),
    ]);
    setCheckIns(c);
    setSnapshots(s);
    setStart(st);
    setActivity(parse<Activity>(act) ?? {});
    setCelebratedState(parse<Celebrated>(cel));
    setPausesState(parse<Pause[]>(pa) ?? []);
    setDailyHistory(parse<DailySet[]>(dh) ?? []);
    setSpends(parseSpends(sp));
    setRepairs(parseRepairs(rp));
    setWeeks(parse<WeekEntry[]>(wk) ?? []);
    setTicks(parse<TaskTick[]>(tk) ?? []);
    setTaskDays(parse<TaskDays>(td) ?? {});
    setLoaded(true);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // The day rolls over while the app is open or when it comes back.
  useEffect(() => {
    const check = () => setToday(dayKey(now()));
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    const timer = setInterval(check, 60_000);
    const off = onClockChange(check);
    return () => {
      sub.remove();
      clearInterval(timer);
      off();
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

  // Each day is judged by the daily habits that applied then, so a change of
  // habits (quitting smoking, adding a watch) does not rewrite past streaks.
  useEffect(() => {
    if (!loaded || !ready) return;
    const ids = habits.filter((h) => h.daily).map((h) => h.id);
    setDailyHistory((prev) => {
      const next = withDailySet(prev, today, start, ids);
      if (next !== prev) store.setSetting('dailyHistory', JSON.stringify(next));
      return next;
    });
  }, [loaded, ready, habits, today, start]);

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
      const c: CheckIn = { day: day ?? today, habit, value, at: now().toISOString() };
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
    setActivity({});
    setCelebratedState(null);
    setPausesState([]);
    setDailyHistory([]);
    setSpends([]);
    setRepairs([]);
    setWeeks([]);
    setTicks([]);
    setTaskDays({});
  }, []);

  const saveWeek = useCallback(
    (e: Omit<WeekEntry, 'day'>) => {
      setWeeks((prev) => {
        const old = prev.find((x) => x.week === e.week);
        const next = [...prev.filter((x) => x.week !== e.week), { ...old, ...e, day: today }].sort((a, b) => a.week.localeCompare(b.week));
        store.setSetting('weeklyCheckIns', JSON.stringify(next));
        return next;
      });
    },
    [today],
  );

  const tick = useCallback(
    (id: string, photo?: string) => {
      setTicks((prev) => {
        if (prev.some((x) => x.id === id)) return prev;
        const next = [...prev, { id, day: today, at: now().toISOString(), ...(photo ? { photo } : {}) }];
        store.setSetting('rankTasks', JSON.stringify(next));
        return next;
      });
    },
    [today],
  );

  const answerTask = useCallback(
    (id: string, day: string, yes: boolean) => {
      setTaskDays((prev) => {
        const had = prev[id] ?? [];
        const days = yes ? [...new Set([...had, day])].sort() : had.filter((d) => d !== day);
        const next = { ...prev, [id]: days };
        store.setSetting('taskDays', JSON.stringify(next));
        if (taskComplete(id, next)) tick(id);
        return next;
      });
    },
    [tick],
  );

  const addSpend = useCallback((spend: Spend) => {
    setSpends((prev) => {
      const next = [...prev, spend];
      store.setSetting('dropsSpent', JSON.stringify(next));
      return next;
    });
  }, []);

  const addRepair = useCallback((repair: Repair) => {
    setRepairs((prev) => {
      const next = [...prev, repair];
      store.setSetting('streakRepairs', JSON.stringify(next));
      return next;
    });
  }, []);

  const setPauses = useCallback((p: Pause[]) => {
    setPausesState(p);
    store.setSetting('pauses', JSON.stringify(p));
  }, []);

  const mark = useCallback(
    (action: ActionId) => {
      setActivity((prev) => {
        const next = withAction(prev, today, action);
        if (next !== prev) store.setSetting('activity', JSON.stringify(next));
        return next;
      });
    },
    [today],
  );

  const setCelebrated = useCallback((c: Celebrated) => {
    setCelebratedState(c);
    store.setSetting('celebrated', JSON.stringify(c));
  }, []);

  const value = useMemo(
    () => ({ loaded, today, checkIns, snapshots, start, habits, tracked, log, clear, reload, forget, recordSnapshot, activity, mark, celebrated, setCelebrated, pauses, setPauses, dailyHistory, spends, addSpend, repairs, addRepair, weeks, saveWeek, ticks, tick, taskDays, answerTask }),
    [loaded, today, checkIns, snapshots, start, habits, tracked, log, clear, reload, forget, recordSnapshot, activity, mark, celebrated, setCelebrated, pauses, setPauses, dailyHistory, spends, addSpend, repairs, addRepair, weeks, saveWeek, ticks, tick, taskDays, answerTask],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function useTracking(): TrackingState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTracking needs a TrackingProvider');
  return v;
}

/**
 * The estimate with the tracked habits applied. Screens that show it call
 * this, so the model only runs once the results exist. The day's point for
 * the history is saved with the check-ins behind it, every day, so the
 * history is complete for anyone who joins Plus later. What is returned is
 * re-scored after every check-in for Plus members and once a week, on the
 * recap day, for everyone else (see plus/rescore.ts).
 */
export function useTrackedEstimate(): TrackedEstimate | null {
  const { answers } = useQuiz();
  const { isPlus } = usePlus();
  const { loaded, tracked, start, today, checkIns, recordSnapshot } = useTracking();
  const estimate = useMemo(() => (tracked ? trackedEstimate(answers, tracked.overrides) : null), [answers, tracked]);
  const scoredOn = estimateDayFor(today, isPlus, start);
  const shown = useMemo(() => {
    if (!tracked || scoredOn === today) return estimate;
    const then = trackedInputs(answers, checkIns, scoredOn);
    return trackedEstimate(answers, then.overrides);
  }, [answers, checkIns, tracked, estimate, scoredOn, today]);
  useEffect(() => {
    if (!loaded || !estimate || !tracked || !start) return;
    recordSnapshot({
      day: today,
      lifeExpectancy: estimate.result.lifeExpectancy,
      gain: estimate.gain,
      basis: tracked.status.map((s) => ({ habit: s.habit, days: s.days, mean: s.mean, counts: s.counts })),
    });
  }, [loaded, estimate, tracked, start, today, recordSnapshot]);
  return shown;
}
