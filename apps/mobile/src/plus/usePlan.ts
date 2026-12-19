/**
 * The 12-week plan for the screens: the program (started once and kept), this
 * week's focus and goal, last week's review, and what the whole plan is
 * worth.
 *
 * The plan's worth is one paired model run: you now, against you with every
 * marker at Tree (smoking at Deep roots, where the model counts you as a
 * former smoker). Next to it, the years your habits already give you over
 * the average person of your age, sex and country, from the same engine.
 */
import { MIN_LEVER_YEARS, prepare, simulate, stableStringify, summarize } from '@vitalic/engine';
import type { Percentiles } from '@vitalic/engine';
import { useEffect, useMemo, useState } from 'react';
import { bundles } from '@/data/registry';
import { averageFor, baselineFor, FULL_RUNS, isCountry, MAX_AGE } from '@/model/run';
import { hasCore, toProfile } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { ROOTED, TOP_STEP } from '@/ranks/engine';
import type { MarkerId, MarkerRank } from '@/ranks/engine';
import { inputAt, useRanks } from '@/ranks/useRanks';
import { store } from '@/storage/db';
import { addDays } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { trackedProfile } from '@/years/worth';
import { daysOnStep, focusOrder, parseProgram, planWeek, programWeek, weekGoal } from './program';
import type { PlanWeek, Program } from './program';

export interface PlanState {
  ready: boolean;
  program: Program | null;
  week: PlanWeek | null;
  /** The climbing marker's rank now. */
  rank: MarkerRank | null;
  /** Years the climbing marker's next rank is worth. */
  gain: Percentiles | undefined;
  /** Days this week on the next step, and the days the week asks for. */
  days: number | null;
  goal: number;
  /** Last week: days on target and the change in the estimate, when there was one. */
  last: { days: number | null; change: number | null } | null;
}

let programCache: Program | null = null;

export function usePlan(): PlanState {
  const { answers } = useQuiz();
  const { today, checkIns, snapshots, loaded } = useTracking();
  const { ranks, gains, gainsReady, ready } = useRanks();
  const [program, setProgram] = useState<Program | null>(programCache);
  const [read, setRead] = useState(programCache !== null);

  useEffect(() => {
    if (programCache) return;
    store.getSetting('planProgram').then((raw) => {
      programCache = parseProgram(raw);
      setProgram(programCache);
      setRead(true);
    });
  }, []);

  // The program starts the first time the plan is opened with its numbers ready.
  useEffect(() => {
    if (!read || program || !ready || !gainsReady || !loaded || ranks.length === 0) return;
    const next: Program = { start: today, order: focusOrder(ranks.map((r) => r.marker), gains) };
    programCache = next;
    setProgram(next);
    store.setSetting('planProgram', JSON.stringify(next));
  }, [read, program, ready, gainsReady, loaded, ranks, gains, today]);

  return useMemo(() => {
    if (!program) return { ready: false, program: null, week: null, rank: null, gain: undefined, days: null, goal: 5, last: null };
    const n = programWeek(program.start, today);
    const week = planWeek(program.order, n);
    const rank = ranks.find((r) => r.marker === week.climbing) ?? null;
    const step = rank ? Math.min(TOP_STEP, rank.rank + 1) : TOP_STEP;
    const from = addDays(program.start, n * 7);
    const days = week.climbing ? daysOnStep(week.climbing, step, checkIns, from, answers) : null;
    let last: PlanState['last'] = null;
    if (n > 0 && week.climbing) {
      const lastFrom = addDays(from, -7);
      const before = [...snapshots].reverse().find((s) => s.day < lastFrom);
      const after = [...snapshots].reverse().find((s) => s.day < from);
      last = {
        days: daysOnStep(week.climbing, step, checkIns, lastFrom, answers),
        change: before && after && after !== before ? after.gain.p50 - before.gain.p50 : null,
      };
    }
    return { ready: true, program, week, rank, gain: week.climbing ? gains[week.climbing] : undefined, days, goal: weekGoal(last?.days ?? null), last };
  }, [program, today, ranks, gains, checkIns, snapshots, answers]);
}

export interface PlanWorth {
  ready: boolean;
  /** Years the whole plan is worth; missing when it changes nothing. */
  total: Percentiles | null;
  /** Years your habits give you over the average person; null when not ahead. */
  ahead: number | null;
}

const worthCache = new Map<string, Omit<PlanWorth, 'ready'>>();

export function usePlanWorth(): PlanWorth {
  const { answers } = useQuiz();
  const { tracked } = useTracking();
  const { ranks, ready } = useRanks();
  const country = isCountry(answers.country) ? answers.country : null;
  const targets = useMemo(
    () => ranks.filter((r) => r.rank < ROOTED).map((r) => inputAt(r.marker, r.marker === 'smoking' ? ROOTED : TOP_STEP, answers)).filter((x): x is NonNullable<typeof x> => x !== null),
    [ranks, answers],
  );
  const key = ready && tracked && country && hasCore(answers) ? stableStringify({ answers, overrides: tracked.overrides, targets }) : null;
  const [out, setOut] = useState<Omit<PlanWorth, 'ready'> | null>(() => (key ? (worthCache.get(key) ?? null) : null));

  useEffect(() => {
    if (!key || !tracked || !country) return;
    const hit = worthCache.get(key);
    if (hit) {
      setOut(hit);
      return;
    }
    setOut(null);
    const timer = setTimeout(() => {
      const profile = trackedProfile(toProfile(answers), tracked.overrides);
      const prepared = prepare(bundles[country](), baselineFor(country, profile.sex), profile, { runs: FULL_RUNS, maxAge: MAX_AGE });
      const base = simulate(prepared, FULL_RUNS);
      const usable = targets.filter(([id]) => prepared.factors.some((f) => f.factor.id === id));
      let total: Percentiles | null = null;
      if (usable.length > 0) {
        const after = simulate(prepared, FULL_RUNS, new Map(usable));
        const diff = new Float64Array(FULL_RUNS);
        for (let r = 0; r < FULL_RUNS; r++) diff[r] = (after.perRun[r] as number) - (base.perRun[r] as number);
        const g = summarize(diff);
        total = g.p50 >= MIN_LEVER_YEARS ? g : null;
      }
      const average = averageFor(country, profile.sex, profile.age);
      const lead = base.lifeExpectancy.p50 - average.lifeExpectancy.p50;
      const next = { total, ahead: lead >= 0.1 ? lead : null };
      worthCache.set(key, next);
      setOut(next);
    }, 0);
    return () => clearTimeout(timer);
    // The key stands for answers, overrides and targets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { ready: out !== null, total: out?.total ?? null, ahead: out?.ahead ?? null };
}
