/**
 * The first week as a guided path. Each day of check-ins opens one more part
 * of the app, so a new user meets it a piece at a time, and the path always
 * shows the next thing to do.
 *
 * The journey day counts days with a check-in, not calendar days: a missed
 * day does not skip anything, it waits. Paused days neither count nor block.
 * Everything opens by day 7 and stays open, also for a restored backup with
 * a long history. Locks pace the first week for free users. They are never
 * a paywall, and Plus members get the features they pay for at once:
 * App Review guideline 3.1.2(a) says subscribers must not have to check in
 * a number of times to get what they bought.
 *
 * Like the retention rules, the path is worked out again from the check-ins
 * and the record of pages opened, so a restore gives the same path.
 */
import type { HabitId } from '../tracking/habits';
import { isPaused } from '../retention/engine';
import type { ActionId, Activity, Pause } from '../retention/engine';

/** Parts of the app that open on a given journey day. */
export type FeatureId =
  | 'result'
  | 'path'
  | 'quests'
  | 'streak'
  | 'points'
  | 'causes'
  | 'trends'
  | 'whatIf'
  | 'league'
  | 'breakdown'
  | 'chests'
  | 'share'
  | 'badges'
  | 'recap'
  | 'rescore';

/** The journey day each part opens on. */
export const UNLOCKS: Record<FeatureId, number> = {
  result: 1,
  path: 1,
  quests: 1,
  streak: 1,
  points: 1,
  causes: 2,
  trends: 3,
  whatIf: 3,
  league: 4,
  breakdown: 5,
  chests: 5,
  share: 6,
  badges: 6,
  recap: 7,
  rescore: 7,
};

/** The parts Plus pays for (see plus/features.ts): open from day 1 for a Plus member. */
export const PLUS_FEATURES: readonly FeatureId[] = ['trends', 'whatIf', 'breakdown', 'recap', 'rescore'];

/** The day everything is open. */
export const LAST_UNLOCK_DAY = 7;
/** Days in a unit of the path after the first week. */
export const UNIT_DAYS = 7;
/** A chest after this many nodes in a unit. */
export const CHEST_EVERY = 3;
/** Points in one day for the day 4 task. */
export const POINTS_GOAL = 50;

const FEATURES = Object.keys(UNLOCKS) as FeatureId[];

export interface JourneyInput {
  checkIns: { day: string }[];
  /** The day tracking started; check-ins before it do not count. */
  start: string | null;
  today: string;
  pauses?: Pause[];
}

/**
 * The days that count for the journey, oldest first: distinct days with a
 * check-in, from the start to today, outside pauses. Check-ins dated after
 * today (a clock change) are ignored.
 */
export function journeyDays(input: JourneyInput): string[] {
  const pauses = input.pauses ?? [];
  const days = new Set<string>();
  for (const c of input.checkIns) {
    if (c.day > input.today) continue;
    if (input.start && c.day < input.start) continue;
    if (isPaused(pauses, c.day)) continue;
    days.add(c.day);
  }
  return [...days].sort();
}

/** 1 on the day of the first result, one more for each day with a check-in. */
export function journeyDay(input: JourneyInput): number {
  return 1 + journeyDays(input).length;
}

export function unlockDay(feature: FeatureId): number {
  return UNLOCKS[feature];
}

export function isUnlocked(feature: FeatureId, day: number, plus = false): boolean {
  return (plus && PLUS_FEATURES.includes(feature)) || day >= UNLOCKS[feature];
}

/** Check-ins still needed before a feature opens; each one moves the day on by one. */
export function checkInsToGo(feature: FeatureId, day: number, plus = false): number {
  return isUnlocked(feature, day, plus) ? 0 : Math.max(0, UNLOCKS[feature] - day);
}

/**
 * Features that opened when the day went from prevDay to day, in the order
 * they open. For a Plus member the paid ones were open already, so they are
 * not announced again.
 */
export function newlyUnlocked(prevDay: number, day: number, plus = false): FeatureId[] {
  return FEATURES.filter((f) => UNLOCKS[f] > prevDay && UNLOCKS[f] <= day && !(plus && PLUS_FEATURES.includes(f))).sort((a, b) => UNLOCKS[a] - UNLOCKS[b]);
}

/** The page behind each explore quest, and the feature that opens it; null is open from day 1. */
const EXPLORE_FEATURE: Record<ActionId, FeatureId | null> = {
  lever: null,
  sources: null,
  causes: 'causes',
  whatIf: 'whatIf',
  progress: 'trends',
  share: 'share',
  recap: 'recap',
};

/**
 * The pages open for the explore quests on a date: those open at the start
 * of that day, so a quest never changes after a check-in during the day.
 */
export function exploreOpenOn(days: string[], date: string): ActionId[] {
  const day = 1 + days.filter((d) => d < date).length;
  return (Object.keys(EXPLORE_FEATURE) as ActionId[]).filter((a) => {
    const f = EXPLORE_FEATURE[a];
    return f === null || isUnlocked(f, day);
  });
}

// ---------- the path ----------

/** What a task node asks for. */
export type TaskKind = 'logOne' | 'checkIn' | 'topChange' | 'topCause' | 'whatIf' | 'points' | 'chest' | 'share' | 'recap';

/** The tasks of the first week, per day. Each day starts with its check-in. */
export const WEEK_ONE: TaskKind[][] = [
  ['logOne', 'topChange'],
  ['checkIn', 'topCause'],
  ['checkIn', 'whatIf'],
  ['checkIn', 'points'],
  ['checkIn', 'chest'],
  ['checkIn', 'share'],
  ['checkIn', 'recap'],
];

/** The page each explore task is done on, as recorded in the activity. */
const TASK_ACTION: Partial<Record<TaskKind, ActionId>> = { topChange: 'lever', topCause: 'causes', whatIf: 'whatIf', share: 'share', recap: 'recap' };
/** The feature a task opens, for tasks that lead to one. */
export const TASK_FEATURE: Partial<Record<TaskKind, FeatureId>> = { topCause: 'causes', whatIf: 'whatIf', chest: 'chests', share: 'share', recap: 'recap' };
/** In the first week, a chest after these days. */
const WEEK_ONE_CHESTS = [2, 4, 6];

export type NodeState = 'done' | 'current' | 'open' | 'locked';

export interface PathNode {
  key: string;
  type: 'task' | 'chest' | 'checkpoint';
  /** Journey day the node belongs to. */
  day: number;
  task?: TaskKind;
  state: NodeState;
  /** 0 to 1, for a ring on a task that is partly done. */
  progress: number;
  /** A check-in that can only be done tomorrow, because today is already counted. */
  waiting: boolean;
}

export interface PathSection {
  key: string;
  kind: 'day' | 'unit';
  /** The day in the first week, or the unit number after it (1 for days 8 to 14). */
  index: number;
  /** For a unit: the daily habit it is themed on. */
  theme?: HabitId;
  /** The first journey day in the section. */
  firstDay: number;
  locked: boolean;
  nodes: PathNode[];
}

export interface PathInput {
  /** Days that count for the journey, oldest first (journeyDays). */
  days: string[];
  today: string;
  /** Share of today's daily habits logged, 0 to 1. */
  todayShare: number;
  activity: Activity;
  /** Points earned per day. */
  points: Record<string, number>;
  /** Days on which the reward chest was opened. */
  chests: string[];
  /** The daily habits, for the unit themes. */
  daily: HabitId[];
}

export interface Path {
  day: number;
  sections: PathSection[];
  current: PathNode | null;
}

/** The unit a journey day after the first week belongs to, from 1. */
export function unitOf(day: number): number {
  return Math.max(1, Math.ceil((day - LAST_UNLOCK_DAY) / UNIT_DAYS));
}

/** The first journey day of a unit. */
export function unitStart(unit: number): number {
  return LAST_UNLOCK_DAY + 1 + (unit - 1) * UNIT_DAYS;
}

/** The habit a unit is themed on, taking turns through the daily habits. */
export function unitTheme(unit: number, daily: HabitId[]): HabitId | undefined {
  return daily.length > 0 ? daily[(unit - 1) % daily.length] : undefined;
}

/**
 * The path: the seven days of the first week with a preview of the first
 * unit, or once past day 7, the current unit and a preview of the next.
 * The current node is the first task not done yet that can be done now.
 */
export function buildPath(input: PathInput): Path {
  const day = input.days.length + 1;
  const doneToday = input.days.includes(input.today);
  /** The date a journey day opened on: the start for day 1, else the check-in that moved the day on. */
  const openedOn = (d: number) => input.days[d - 2] ?? input.today;
  const everDid = (action: ActionId) => Object.values(input.activity).some((list) => list.includes(action));

  function taskStatus(task: TaskKind, d: number): { done: boolean; progress: number; waiting: boolean } {
    if (task === 'logOne' || task === 'checkIn') {
      const k = input.days[d - 1];
      if (!k) return { done: false, progress: 0, waiting: doneToday };
      if (k === input.today && task === 'checkIn') return { done: input.todayShare >= 1, progress: input.todayShare, waiting: false };
      return { done: true, progress: 1, waiting: false };
    }
    if (task === 'points') {
      const from = openedOn(d);
      const best = Math.max(0, ...Object.entries(input.points).filter(([k]) => k >= from).map(([, v]) => v));
      return { done: best >= POINTS_GOAL, progress: Math.min(1, best / POINTS_GOAL), waiting: false };
    }
    if (task === 'chest') {
      const from = openedOn(d);
      const done = input.chests.some((k) => k >= from);
      return { done, progress: done ? 1 : 0, waiting: false };
    }
    const done = everDid(TASK_ACTION[task] as ActionId);
    return { done, progress: done ? 1 : 0, waiting: false };
  }

  const taskNode = (key: string, task: TaskKind, d: number): PathNode => {
    const locked = d > day;
    const s = locked ? { done: false, progress: 0, waiting: false } : taskStatus(task, d);
    return { key, type: 'task', day: d, task, state: locked ? 'locked' : s.done ? 'done' : 'open', progress: s.progress, waiting: s.waiting };
  };
  /** A chest or checkpoint opens once every task before it in its stretch is done. */
  const rewardNode = (key: string, type: 'chest' | 'checkpoint', d: number, before: PathNode[]): PathNode => {
    const done = before.length > 0 && before.every((n) => n.state === 'done');
    return { key, type, day: d, state: done ? 'done' : d > day ? 'locked' : 'open', progress: done ? 1 : 0, waiting: false };
  };

  const sections: PathSection[] = [];
  const weekOne = (): PathSection[] =>
    WEEK_ONE.map((tasks, i) => {
      const d = i + 1;
      const nodes = tasks.map((task) => taskNode(`d${d}-${task}`, task, d));
      return { key: `day-${d}`, kind: 'day' as const, index: d, firstDay: d, locked: d > day, nodes };
    });
  const unit = (u: number): PathSection => {
    const first = unitStart(u);
    const nodes: PathNode[] = [];
    let stretch: PathNode[] = [];
    for (let i = 0; i < UNIT_DAYS; i++) {
      const n = taskNode(`u${u}-d${first + i}`, 'checkIn', first + i);
      nodes.push(n);
      stretch.push(n);
      if ((i + 1) % CHEST_EVERY === 0 && i + 1 < UNIT_DAYS) {
        nodes.push(rewardNode(`u${u}-chest${i + 1}`, 'chest', first + i, stretch));
        stretch = [];
      }
    }
    const tasks = nodes.filter((n) => n.type === 'task');
    nodes.push(rewardNode(`u${u}-checkpoint`, 'checkpoint', first + UNIT_DAYS - 1, tasks));
    return { key: `unit-${u}`, kind: 'unit', index: u, theme: unitTheme(u, input.daily), firstDay: first, locked: first > day, nodes };
  };

  if (day <= LAST_UNLOCK_DAY) {
    const days = weekOne();
    // Chests between days and a checkpoint at the end of the week.
    for (const s of days) {
      if (WEEK_ONE_CHESTS.includes(s.index)) {
        const stretch = days.filter((x) => x.index > s.index - 2 && x.index <= s.index).flatMap((x) => x.nodes);
        s.nodes.push(rewardNode(`d${s.index}-chest`, 'chest', s.index, stretch));
      }
    }
    const last = days[days.length - 1] as PathSection;
    last.nodes.push(rewardNode('week1-checkpoint', 'checkpoint', LAST_UNLOCK_DAY, days.flatMap((s) => s.nodes.filter((n) => n.type === 'task'))));
    sections.push(...days, unit(1));
  } else {
    const u = unitOf(day);
    sections.push(unit(u), unit(u + 1));
  }

  // The current node: the first task left that can be done now, else the check-in waiting for tomorrow.
  const open = sections.flatMap((s) => s.nodes).filter((n) => n.type === 'task' && n.state === 'open');
  const current = open.find((n) => !n.waiting) ?? open[0] ?? null;
  if (current) current.state = 'current';
  return { day, sections, current };
}
