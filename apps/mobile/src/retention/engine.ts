/**
 * The daily loop that brings people back: a streak with freezes, small daily
 * quests, points and levels, a weekly goal and milestones with tiers.
 *
 * Everything here is worked out again from the check-ins and the record of
 * which pages were opened, so nothing can drift, a restored backup gives the
 * same result, and back-filling a missed day repairs the streak honestly.
 * The rules reward showing up and meeting targets, never a particular
 * number, and missing a day costs nothing but the streak.
 */
import { addDays, dayKey, daysBetween, parseDay } from '../tracking/habits';
import type { CheckIn, HabitId } from '../tracking/habits';

/** Pages and actions that count toward the explore quests. */
export type ActionId = 'lever' | 'whatIf' | 'causes' | 'sources' | 'progress' | 'share';
export const ACTIONS: ActionId[] = ['lever', 'whatIf', 'causes', 'sources', 'progress', 'share'];
/** The explore quests rotate through these; sharing is never asked for. */
const EXPLORE: ActionId[] = ['lever', 'whatIf', 'causes', 'sources', 'progress'];

/** Which actions were taken on which day. */
export type Activity = Record<string, ActionId[]>;
/** Days of activity kept; older days only matter for points already earned. */
export const ACTIVITY_DAYS = 400;

/** Points. */
export const XP = {
  checkIn: 10,
  target: 5,
  quest: 20,
  allQuests: 30,
  streakMilestone: 50,
  weekGoal: 100,
} as const;

/** Streak lengths that earn a bonus and a celebration. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 365, 500, 730, 1000];
/** Full days in a row that earn one streak freeze. */
export const FREEZE_EVERY = 7;
/** Most freezes held at once. */
export const MAX_FREEZES = 2;
/** Full days a week for the weekly goal. */
export const WEEK_GOAL = 5;
/** Sleep logged before this hour counts for the morning quest. */
export const MORNING_HOUR = 10;

export type QuestKind = 'logAll' | 'target' | 'twoTargets' | 'morningSleep' | 'explore';

export interface Quest {
  id: string;
  kind: QuestKind;
  habit?: HabitId;
  action?: ActionId;
  goal: number;
}

export interface QuestProgress extends Quest {
  progress: number;
  done: boolean;
}

/** What happened on one day, the input for quests and points. */
export interface DayFacts {
  day: string;
  logged: Set<HabitId>;
  met: Set<HabitId>;
  actions: Set<ActionId>;
  /** Sleep for this day was logged on the day itself before the morning hour. */
  morningSleep: boolean;
}

/** A small, stable hash of a day, so each day gets its own quests. */
function seed(day: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < day.length; i++) {
    h ^= day.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Three quests for a day: finish the check-in, one target to meet and one
 * page to explore. The same day always gets the same quests.
 */
export function questsFor(day: string, daily: HabitId[]): Quest[] {
  if (daily.length === 0) return [];
  const quests: Quest[] = [{ id: 'logAll', kind: 'logAll', goal: daily.length }];
  const targets: Quest[] = daily.map((h) => ({ id: `target:${h}`, kind: 'target', habit: h, goal: 1 }));
  if (daily.length >= 2) targets.push({ id: 'twoTargets', kind: 'twoTargets', goal: 2 });
  if (daily.includes('sleep')) targets.push({ id: 'morningSleep', kind: 'morningSleep', goal: 1 });
  quests.push(targets[seed(day, 1) % targets.length] as Quest);
  const action = EXPLORE[seed(day, 2) % EXPLORE.length] as ActionId;
  quests.push({ id: `explore:${action}`, kind: 'explore', action, goal: 1 });
  return quests;
}

export function questProgress(q: Quest, f: DayFacts, daily: HabitId[]): QuestProgress {
  let progress = 0;
  switch (q.kind) {
    case 'logAll':
      progress = daily.filter((h) => f.logged.has(h)).length;
      break;
    case 'target':
      progress = q.habit && f.met.has(q.habit) ? 1 : 0;
      break;
    case 'twoTargets':
      progress = daily.filter((h) => f.met.has(h)).length;
      break;
    case 'morningSleep':
      progress = f.morningSleep ? 1 : 0;
      break;
    case 'explore':
      progress = q.action && f.actions.has(q.action) ? 1 : 0;
      break;
  }
  progress = Math.min(progress, q.goal);
  return { ...q, progress, done: progress >= q.goal };
}

/** Points needed to reach a level, counted from zero. Level 1 starts at 0. */
export function xpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  return 100 * n + 25 * n * Math.max(0, n - 1);
}

export function levelFor(xp: number): { level: number; into: number; span: number } {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const floor = xpForLevel(level);
  return { level, into: xp - floor, span: xpForLevel(level + 1) - floor };
}

/** Monday of the week a day falls in. */
export function weekStart(day: string): string {
  return addDays(day, -((parseDay(day).getDay() + 6) % 7));
}

export interface DayResult {
  day: string;
  full: boolean;
  /** A missed day that a freeze covered. */
  frozen: boolean;
  /** Streak at the end of the day. */
  streak: number;
  xp: number;
  quests: QuestProgress[];
}

export interface RetentionInput {
  checkIns: CheckIn[];
  /** The daily habits that make a full day. */
  daily: HabitId[];
  /** Whether a check-in meets its habit's target. */
  meets: (c: CheckIn) => boolean;
  activity: Activity;
  /** The day tracking started; days before it are not counted. */
  start: string | null;
  today: string;
}

export interface RetentionState {
  days: DayResult[];
  today: DayResult;
  streak: number;
  best: number;
  freezes: number;
  /** Today is not full yet and the streak is running, so tonight decides it. */
  atRisk: boolean;
  /** Yesterday was missed and nothing covered it, but logging it now would. */
  repairable: boolean;
  xp: number;
  level: ReturnType<typeof levelFor>;
  week: { start: string; full: number; goal: number; days: { day: string; full: boolean; frozen: boolean; future: boolean }[] };
  stats: Stats;
}

export interface Stats {
  bestStreak: number;
  checkIns: number;
  targetsMet: number;
  quests: number;
  perfectDays: number;
  weeks: number;
  smokeFree: number;
  explored: number;
}

function factsFor(day: string, items: CheckIn[], meets: (c: CheckIn) => boolean, activity: Activity): DayFacts {
  const sleep = items.find((c) => c.habit === 'sleep');
  let morningSleep = false;
  if (sleep && sleep.at) {
    const at = new Date(sleep.at);
    morningSleep = !Number.isNaN(at.getTime()) && dayKey(at) === day && at.getHours() < MORNING_HOUR;
  }
  return {
    day,
    logged: new Set(items.map((c) => c.habit)),
    met: new Set(items.filter(meets).map((c) => c.habit)),
    actions: new Set(activity[day] ?? []),
    morningSleep,
  };
}

/** Works out the streak, points, quests and stats from the start to today. */
export function computeRetention(input: RetentionInput): RetentionState {
  const { checkIns, daily, meets, activity, today } = input;
  const byDay = new Map<string, CheckIn[]>();
  for (const c of checkIns) {
    if (c.day > today) continue;
    const list = byDay.get(c.day) ?? [];
    list.push(c);
    byDay.set(c.day, list);
  }
  const firstLogged = [...byDay.keys()].sort()[0];
  const firstAction = Object.keys(activity).sort()[0];
  const candidates = [input.start, firstLogged, firstAction].filter((d): d is string => typeof d === 'string' && d <= today);
  const first = candidates.sort()[0] ?? today;

  const days: DayResult[] = [];
  let streak = 0;
  let best = 0;
  let freezes = 0;
  let quests = 0;
  let perfect = 0;
  let weeks = 0;
  let targets = 0;
  let smokeRun = 0;
  let smokeBest = 0;
  const weekFull = new Map<string, number>();
  const explored = new Set<ActionId>();

  const span = Math.max(0, daysBetween(first, today));
  for (let i = 0; i <= span; i++) {
    const day = addDays(first, i);
    const items = byDay.get(day) ?? [];
    const f = factsFor(day, items, meets, activity);
    for (const a of f.actions) explored.add(a);
    const full = daily.length > 0 && daily.every((h) => f.logged.has(h));
    let frozen = false;
    let xp = items.length * XP.checkIn + items.filter((c) => daily.includes(c.habit) && f.met.has(c.habit)).length * XP.target;
    targets += daily.filter((h) => f.met.has(h)).length;

    if (full) {
      streak++;
      if (streak % FREEZE_EVERY === 0 && freezes < MAX_FREEZES) freezes++;
      if (STREAK_MILESTONES.includes(streak)) xp += XP.streakMilestone;
      best = Math.max(best, streak);
      const wk = weekStart(day);
      const n = (weekFull.get(wk) ?? 0) + 1;
      weekFull.set(wk, n);
      if (n === WEEK_GOAL) {
        xp += XP.weekGoal;
        weeks++;
      }
    } else if (day !== today) {
      if (streak > 0 && freezes > 0) {
        freezes--;
        frozen = true;
      } else {
        streak = 0;
      }
    }

    const smoke = items.find((c) => c.habit === 'smokeFree');
    if (smoke?.value === 1) smokeRun++;
    else if (day !== today || smoke) smokeRun = 0;
    smokeBest = Math.max(smokeBest, smokeRun);

    const qs = questsFor(day, daily).map((q) => questProgress(q, f, daily));
    const doneCount = qs.filter((q) => q.done).length;
    xp += doneCount * XP.quest;
    quests += doneCount;
    if (qs.length > 0 && doneCount === qs.length) {
      xp += XP.allQuests;
      perfect++;
    }
    days.push({ day, full, frozen, streak, xp, quests: qs });
  }

  const todayResult = days[days.length - 1] as DayResult;
  const xp = days.reduce((s, d) => s + d.xp, 0);
  const yesterday = days.find((d) => d.day === addDays(today, -1));
  const dayBefore = days.find((d) => d.day === addDays(today, -2));
  const repairable = !!yesterday && !yesterday.full && !yesterday.frozen && !!dayBefore && dayBefore.streak > 0;

  const wk = weekStart(today);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(wk, i);
    const r = days.find((d) => d.day === day);
    return { day, full: !!r?.full, frozen: !!r?.frozen, future: day > today };
  });

  return {
    days,
    today: todayResult,
    streak,
    best,
    freezes,
    atRisk: streak > 0 && !todayResult.full,
    repairable,
    xp,
    level: levelFor(xp),
    week: { start: wk, full: weekFull.get(wk) ?? 0, goal: WEEK_GOAL, days: weekDays },
    stats: {
      bestStreak: best,
      checkIns: checkIns.filter((c) => c.day <= today).length,
      targetsMet: targets,
      quests,
      perfectDays: perfect,
      weeks,
      smokeFree: smokeBest,
      explored: explored.size,
    },
  };
}

/** Milestones with tiers. Each tier is a count to reach. */
export interface BadgeDef {
  id: keyof Stats;
  chapter: 'you' | 'sleep' | 'mind' | 'fitness' | 'movement' | 'food' | 'safety' | 'substances' | 'money';
  tiers: number[];
}

export const BADGES: BadgeDef[] = [
  { id: 'bestStreak', chapter: 'substances', tiers: [3, 7, 30, 100, 365] },
  { id: 'checkIns', chapter: 'mind', tiers: [10, 50, 200, 500, 1000] },
  { id: 'targetsMet', chapter: 'movement', tiers: [10, 50, 150, 400, 1000] },
  { id: 'quests', chapter: 'safety', tiers: [5, 25, 100, 300, 1000] },
  { id: 'perfectDays', chapter: 'money', tiers: [1, 7, 30, 100, 365] },
  { id: 'weeks', chapter: 'fitness', tiers: [1, 4, 12, 26, 52] },
  { id: 'smokeFree', chapter: 'food', tiers: [1, 7, 30, 90, 365] },
  { id: 'explored', chapter: 'sleep', tiers: [1, 3, 6] },
];

export interface BadgeState {
  def: BadgeDef;
  value: number;
  /** Tiers reached, 0 for none. */
  tier: number;
  /** The next count to reach, or null at the top tier. */
  next: number | null;
}

export function badgesFor(stats: Stats, smoker: boolean): BadgeState[] {
  return BADGES.filter((b) => b.id !== 'smokeFree' || smoker || stats.smokeFree > 0).map((def) => {
    const value = stats[def.id];
    const tier = def.tiers.filter((n) => value >= n).length;
    return { def, value, tier, next: def.tiers[tier] ?? null };
  });
}

/** Adds an action to today's record, keeping only recent days. */
export function withAction(activity: Activity, day: string, action: ActionId): Activity {
  const list = activity[day] ?? [];
  if (list.includes(action)) return activity;
  const next: Activity = { ...activity, [day]: [...list, action] };
  const cutoff = addDays(day, -ACTIVITY_DAYS);
  for (const d of Object.keys(next)) if (d < cutoff) delete next[d];
  return next;
}

/** What the user has already been shown a celebration for. */
export interface Celebrated {
  level: number;
  streak: number;
  badges: Partial<Record<keyof Stats, number>>;
}

export type Celebration =
  | { kind: 'level'; level: number }
  | { kind: 'streak'; days: number }
  | { kind: 'badge'; badge: BadgeState };

/** Celebrations not shown yet, biggest news first. */
export function pendingCelebrations(state: RetentionState, badges: BadgeState[], seen: Celebrated): Celebration[] {
  const out: Celebration[] = [];
  const milestone = [...STREAK_MILESTONES].reverse().find((m) => state.streak >= m);
  if (milestone && milestone > seen.streak) out.push({ kind: 'streak', days: milestone });
  if (state.level.level > seen.level) out.push({ kind: 'level', level: state.level.level });
  for (const b of badges) if (b.tier > (seen.badges[b.def.id] ?? 0)) out.push({ kind: 'badge', badge: b });
  return out;
}

/** The record after everything now earned has been shown. */
export function celebratedNow(state: RetentionState, badges: BadgeState[]): Celebrated {
  const milestone = [...STREAK_MILESTONES].reverse().find((m) => state.streak >= m) ?? 0;
  return { level: state.level.level, streak: milestone, badges: Object.fromEntries(badges.map((b) => [b.def.id, b.tier])) };
}
