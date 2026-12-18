/**
 * The daily loop that brings people back: a streak with freezes and pauses,
 * daily quests with a reward chest, points and levels with ranks, a weekly
 * league against your own past weeks, a monthly challenge, mastery per
 * habit and milestones with tiers.
 *
 * Everything here is worked out again from the check-ins, the record of
 * pages opened, the pauses and the history of which habits applied, so
 * nothing can drift and a restored backup gives the same result. The rules
 * reward showing up and meeting targets, never a particular number.
 *
 * Edge cases handled on purpose:
 * - The set of daily habits changes (someone quits smoking, adds a watch):
 *   each day is judged by the habits that applied on that day.
 * - Back-filling: a missed day logged within LATE_DAYS repairs the streak;
 *   logging further back still feeds the estimate but earns no streak or
 *   points, so a month cannot be filled in after the fact.
 * - Pauses: up to PAUSE_DAYS_PER_YEAR days a year can be paused for illness
 *   or travel; a paused day neither breaks the streak nor uses a freeze.
 * - Comebacks: the first full day after a break of COMEBACK_GAP days earns a
 *   bonus, so returning feels like a win instead of a loss.
 * - Edits: removing a check-in takes its points back, and a level that was
 *   celebrated is never celebrated twice.
 * - Check-ins dated after today (a phone clock change) are ignored.
 */
import { addDays, dayKey, daysBetween, parseDay } from '../tracking/habits';
import type { CheckIn, HabitId } from '../tracking/habits';

/** Pages and actions that count toward the explore quests. */
export type ActionId = 'lever' | 'whatIf' | 'causes' | 'sources' | 'progress' | 'share' | 'recap';
export const ACTIONS: ActionId[] = ['lever', 'whatIf', 'causes', 'sources', 'progress', 'share', 'recap'];
/** The explore quests rotate through these; sharing is never asked for. */
const EXPLORE: ActionId[] = ['lever', 'whatIf', 'causes', 'sources', 'progress'];
/** Pages that count toward the explorer milestone. */
const EXPLORABLE: ActionId[] = ['lever', 'whatIf', 'causes', 'sources', 'progress', 'share'];

/** Which actions were taken on which day. */
export type Activity = Record<string, ActionId[]>;
/** Days of activity kept; older days only matter for points already earned. */
export const ACTIVITY_DAYS = 400;

/** Points. */
export const XP = {
  checkIn: 10,
  target: 5,
  perfect: 25,
  quest: 20,
  allQuests: 30,
  streakMilestone: 50,
  weekGoal: 100,
  monthGoal: 150,
  comeback: 50,
  mastery: 25,
} as const;

/** Streak lengths that earn a bonus and a celebration. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 365, 500, 730, 1000];
/** Full days in a row that earn one streak freeze. */
export const FREEZE_EVERY = 7;
/** Most freezes held at once on the free plan. */
export const MAX_FREEZES = 2;
/** Most freezes held at once for Plus members. */
export const PLUS_MAX_FREEZES = 5;
/** Full days in a row after a missed day that earn the streak back, for free. */
export const EARN_BACK_DAYS = 2;

/** Days back a broken streak can still be repaired. */
export const REPAIR_DAYS = 3;
/** Full days a week for the weekly goal. */
export const WEEK_GOAL = 5;
/** Full days a month for the monthly challenge. */
export const MONTH_GOAL = 20;
/** Sleep logged before this hour counts for the morning quest. */
export const MORNING_HOUR = 10;
/** A check-in saved more than this many days after its day earns no streak or points. */
export const LATE_DAYS = 2;
/** Days without a full day that make the next full day a comeback. */
export const COMEBACK_GAP = 3;
/** Days a year that can be paused. */
export const PAUSE_DAYS_PER_YEAR = 14;
/** Chance in 100 that the reward chest also holds a streak freeze. */
const CHEST_FREEZE_CHANCE = 15;
/** Days on target for each mastery level of a habit. */
export const MASTERY = [3, 7, 14, 30, 60, 100, 180, 365];
/** Levels per rank title. */
export const LEVELS_PER_RANK = 5;
export const RANKS = ['starter', 'regular', 'committed', 'dedicated', 'steady', 'seasoned', 'master', 'legend'] as const;
export type Rank = (typeof RANKS)[number];

/** The weekly league, a ladder against your own weeks. */
export const LEAGUES = [
  { id: 'bronze', chapter: 'substances' },
  { id: 'silver', chapter: 'mind' },
  { id: 'gold', chapter: 'safety' },
  { id: 'sapphire', chapter: 'sleep' },
  { id: 'amethyst', chapter: 'you' },
  { id: 'emerald', chapter: 'movement' },
  { id: 'diamond', chapter: 'fitness' },
] as const;
export type LeagueId = (typeof LEAGUES)[number]['id'];
/** Points in a week that move you up from a league. */
export function promoteAt(tier: number): number {
  return 500 + 250 * tier;
}
/** Points in a week below which you move down; the first league has no floor. */
export function demoteBelow(tier: number): number {
  return tier === 0 ? 0 : 100 + 150 * tier;
}

export type QuestKind = 'logAll' | 'target' | 'twoTargets' | 'perfect' | 'morningSleep' | 'weighIn' | 'explore';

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
  /** Check-ins saved in time to count. */
  logged: Set<HabitId>;
  met: Set<HabitId>;
  actions: Set<ActionId>;
  /** Sleep for this day was logged on the day itself before the morning hour. */
  morningSleep: boolean;
}

/** The daily habits from a day on, recorded when the set changes. */
export interface DailySet {
  from: string;
  habits: HabitId[];
}

/** A pause from one day to another, both included. */
export interface Pause {
  from: string;
  to: string;
}

/** A small, stable hash of a day, so each day gets its own quests and chest. */
export function seed(day: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < day.length; i++) {
    h ^= day.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

export interface QuestContext {
  /** Level at the start of the day; harder quests come in as it grows. */
  level?: number;
  /** Habits that are logged when you like, such as weight. */
  occasional?: HabitId[];
  /** Pages open on the day, in the first week of the path; all of them when left out. */
  explore?: ActionId[];
}

/**
 * The explore page for a day. Stepping three places a day through the five
 * pages visits each one every five days and never repeats the day before.
 * A page that is not open yet hands over to the next one that is.
 */
function exploreFor(day: string, open: ActionId[] = EXPLORE): ActionId {
  const n = Math.round(parseDay(day).getTime() / 86_400_000);
  const first = (((n * 3) % EXPLORE.length) + EXPLORE.length) % EXPLORE.length;
  for (let i = 0; i < EXPLORE.length; i++) {
    const action = EXPLORE[(first + i) % EXPLORE.length] as ActionId;
    if (open.includes(action)) return action;
  }
  return EXPLORE[first] as ActionId;
}

/**
 * Three quests for a day: finish the check-in, one target to meet and one
 * page to explore. Harder targets join as the level grows, and a weigh-in
 * comes up on Mondays for people who track weight. The same day always gets
 * the same quests.
 */
export function questsFor(day: string, daily: HabitId[], ctx: QuestContext = {}): Quest[] {
  if (daily.length === 0) return [];
  const level = ctx.level ?? 1;
  const quests: Quest[] = [{ id: 'logAll', kind: 'logAll', goal: daily.length }];
  const isMonday = parseDay(day).getDay() === 1;
  if (isMonday && ctx.occasional?.includes('weight')) {
    quests.push({ id: 'weighIn', kind: 'weighIn', habit: 'weight', goal: 1 });
  } else {
    const targets: Quest[] = daily.map((h) => ({ id: `target:${h}`, kind: 'target', habit: h, goal: 1 }));
    if (daily.includes('sleep')) targets.push({ id: 'morningSleep', kind: 'morningSleep', goal: 1 });
    if (daily.length >= 2 && level >= 3) targets.push({ id: 'twoTargets', kind: 'twoTargets', goal: 2 });
    if (daily.length >= 2 && level >= 8) targets.push({ id: 'perfect', kind: 'perfect', goal: daily.length });
    quests.push(targets[seed(day, 1) % targets.length] as Quest);
  }
  const action = exploreFor(day, ctx.explore);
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
    case 'perfect':
      progress = daily.filter((h) => f.met.has(h)).length;
      break;
    case 'morningSleep':
      progress = f.morningSleep ? 1 : 0;
      break;
    case 'weighIn':
      progress = f.logged.has('weight') ? 1 : 0;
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

export function rankFor(level: number): Rank {
  return RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / LEVELS_PER_RANK))] as Rank;
}

/** Monday of the week a day falls in. */
export function weekStart(day: string): string {
  return addDays(day, -((parseDay(day).getDay() + 6) % 7));
}

/** The month of a day, YYYY-MM. */
export function monthOf(day: string): string {
  return day.slice(0, 7);
}

export function isPaused(pauses: Pause[], day: string): boolean {
  return pauses.some((p) => p.from <= day && day <= p.to);
}

/** Paused days already used or booked in a calendar year. */
export function pauseDaysInYear(pauses: Pause[], year: number): number {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  let n = 0;
  for (const p of pauses) {
    const from = p.from > first ? p.from : first;
    const to = p.to < last ? p.to : last;
    if (from <= to) n += daysBetween(from, to) + 1;
  }
  return n;
}

/** The daily habits that applied on a day. */
export function dailyOn(history: DailySet[], current: HabitId[], day: string): HabitId[] {
  if (history.length === 0) return current;
  const sorted = [...history].sort((a, b) => a.from.localeCompare(b.from));
  let set = (sorted[0] as DailySet).habits;
  for (const h of sorted) if (h.from <= day) set = h.habits;
  return set;
}

/** Whether a check-in was saved in time to count for the streak and points. */
export function onTime(c: CheckIn): boolean {
  if (!c.at) return true;
  const at = new Date(c.at);
  if (Number.isNaN(at.getTime())) return true;
  return dayKey(at) <= addDays(c.day, LATE_DAYS);
}

export interface Chest {
  points: number;
  freeze: boolean;
}

export interface DayResult {
  day: string;
  daily: HabitId[];
  full: boolean;
  /** Every daily habit met its target. */
  perfect: boolean;
  /** A missed day that a freeze covered. */
  frozen: boolean;
  paused: boolean;
  /** The first full day after a break. */
  comeback: boolean;
  /** Streak at the end of the day. */
  streak: number;
  xp: number;
  quests: QuestProgress[];
  /** The reward chest, once every quest is done. */
  chest: Chest | null;
  /** Habits that reached a new mastery level this day. */
  masteryUps: { habit: HabitId; level: number }[];
}

export interface HabitMastery {
  habit: HabitId;
  /** Days on target, all time. */
  days: number;
  level: number;
  /** Days on target to the next level, or null at the top. */
  next: number | null;
  /** Days in a row on target, ending today or yesterday. */
  streak: number;
  best: number;
}

export interface WeekResult {
  start: string;
  points: number;
  full: number;
  perfect: number;
  quests: number;
  /** League tier during the week. */
  tier: number;
  /** What the week did to the league; null for the current week. */
  move: 'up' | 'down' | 'stay' | null;
  /** Habit with the most days on target, if any. */
  bestHabit: HabitId | null;
  bestHabitDays: number;
  /** Streak at the end of the week. */
  streakEnd: number;
}

export interface RetentionInput {
  checkIns: CheckIn[];
  /** The daily habits now. */
  daily: HabitId[];
  /** When the set of daily habits changed. Empty means the current set always applied. */
  dailyHistory?: DailySet[];
  /** Habits logged when you like, such as weight. */
  occasional?: HabitId[];
  /** Whether a check-in meets its habit's target. */
  meets: (c: CheckIn) => boolean;
  activity: Activity;
  pauses?: Pause[];
  /** The day tracking started; days before it are not counted. */
  start: string | null;
  today: string;
  /** Pages open on a day, for the explore quests; all of them when left out. */
  exploreOn?: (day: string) => ActionId[];
  /** Most freezes held at once: MAX_FREEZES, or PLUS_MAX_FREEZES for Plus. */
  maxFreezes?: number;
  /** Days a freeze was bought with Drops, one entry per freeze. */
  boughtFreezes?: string[];
  /** Missed days a streak repair covers, as if a freeze had. */
  repairs?: string[];
  /** Extra points per day, from rank-ups and rank tasks. */
  bonus?: Record<string, number>;
}

export interface Stats {
  bestStreak: number;
  checkIns: number;
  targetsMet: number;
  quests: number;
  perfectDays: number;
  perfectCheckIns: number;
  weeks: number;
  months: number;
  comebacks: number;
  smokeFree: number;
  explored: number;
  mastery: number;
  league: number;
}

export interface RetentionState {
  days: DayResult[];
  today: DayResult;
  streak: number;
  best: number;
  freezes: number;
  /** Most freezes that can be held at once. */
  maxFreezes: number;
  /**
   * The latest missed day that broke a running streak, within REPAIR_DAYS,
   * with the streak it ended; null when nothing is broken.
   */
  broken: { day: string; streak: number } | null;
  /** Today is not full yet and the streak is running, so tonight decides it. */
  atRisk: boolean;
  /** Yesterday was missed and nothing covered it, but logging it now would. */
  repairable: boolean;
  /**
   * A streak broken so recently that full days right after it can still earn
   * it back: the streak it had and the full days still needed, today included.
   */
  earnBack: { day: string; streak: number; left: number } | null;
  /** Today would be a comeback: the last full day was a while ago. */
  comebackReady: boolean;
  pausedToday: boolean;
  activePause: Pause | null;
  xp: number;
  level: ReturnType<typeof levelFor>;
  rank: Rank;
  week: { start: string; full: number; goal: number; points: number; days: { day: string; full: boolean; frozen: boolean; paused: boolean; future: boolean }[] };
  month: { id: string; full: number; goal: number; daysLeft: number };
  league: { tier: number; points: number; promoteAt: number; demoteBelow: number; history: WeekResult[] };
  mastery: HabitMastery[];
  stats: Stats;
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

function masteryLevel(days: number): number {
  return MASTERY.filter((n) => days >= n).length;
}

/** Works out the streak, points, quests, league and stats from the start to today. */
export function computeRetention(input: RetentionInput): RetentionState {
  const { checkIns, meets, activity, today } = input;
  const history = input.dailyHistory ?? [];
  const pauses = input.pauses ?? [];
  const occasional = input.occasional ?? [];
  const maxFreezes = input.maxFreezes ?? MAX_FREEZES;
  const repairs = new Set(input.repairs ?? []);
  const bought = new Map<string, number>();
  for (const d of input.boughtFreezes ?? []) bought.set(d, (bought.get(d) ?? 0) + 1);
  let broken: { day: string; streak: number } | null = null;

  // Only check-ins up to today, saved in time, count here.
  const byDay = new Map<string, CheckIn[]>();
  for (const c of checkIns) {
    if (c.day > today || !onTime(c)) continue;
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
  let xpTotal = 0;
  let lastFull: string | null = null;
  const stats: Stats = {
    bestStreak: 0,
    checkIns: 0,
    targetsMet: 0,
    quests: 0,
    perfectDays: 0,
    perfectCheckIns: 0,
    weeks: 0,
    months: 0,
    comebacks: 0,
    smokeFree: 0,
    explored: 0,
    mastery: 0,
    league: 0,
  };
  let smokeRun = 0;
  const weekFull = new Map<string, number>();
  const monthFull = new Map<string, number>();
  const explored = new Set<ActionId>();
  const habitDays = new Map<HabitId, number>();
  const habitRun = new Map<HabitId, { run: number; last: string; best: number }>();

  /** Whether a day was fully logged, looked up ahead of the loop for earn-backs. */
  const fullOn = (day: string): boolean => {
    if (day > today) return false;
    const daily = dailyOn(history, input.daily, day);
    const f = factsFor(day, byDay.get(day) ?? [], meets, activity);
    return daily.length > 0 && daily.every((h) => f.logged.has(h));
  };

  const span = Math.max(0, daysBetween(first, today));
  for (let i = 0; i <= span; i++) {
    const day = addDays(first, i);
    const daily = dailyOn(history, input.daily, day);
    const items = byDay.get(day) ?? [];
    const f = factsFor(day, items, meets, activity);
    for (const a of f.actions) if (EXPLORABLE.includes(a)) explored.add(a);
    const paused = isPaused(pauses, day);
    const full = daily.length > 0 && daily.every((h) => f.logged.has(h));
    const metDaily = daily.filter((h) => f.met.has(h));
    const perfect = full && metDaily.length === daily.length;
    const levelAtStart = levelFor(xpTotal).level;
    // Freezes bought with Drops arrive at the start of their day, up to the cap.
    freezes = Math.min(maxFreezes, freezes + (bought.get(day) ?? 0));
    let frozen = false;
    let comeback = false;
    let xp = items.length * XP.checkIn + metDaily.length * XP.target;
    stats.checkIns += items.length;
    stats.targetsMet += metDaily.length;
    if (perfect) {
      xp += XP.perfect;
      stats.perfectCheckIns++;
    }

    if (full) {
      // A comeback is the first full day after a break that pauses do not explain.
      if (lastFull !== null) {
        let missed = 0;
        for (let d = addDays(lastFull, 1); d < day; d = addDays(d, 1)) if (!isPaused(pauses, d)) missed++;
        if (missed >= COMEBACK_GAP && streak === 0) {
          comeback = true;
          xp += XP.comeback;
          stats.comebacks++;
        }
      }
      lastFull = day;
      streak++;
      if (streak % FREEZE_EVERY === 0 && freezes < maxFreezes) freezes++;
      if (STREAK_MILESTONES.includes(streak)) xp += XP.streakMilestone;
      best = Math.max(best, streak);
      const wk = weekStart(day);
      const wn = (weekFull.get(wk) ?? 0) + 1;
      weekFull.set(wk, wn);
      if (wn === WEEK_GOAL) {
        xp += XP.weekGoal;
        stats.weeks++;
      }
      const mo = monthOf(day);
      const mn = (monthFull.get(mo) ?? 0) + 1;
      monthFull.set(mo, mn);
      if (mn === MONTH_GOAL) {
        xp += XP.monthGoal;
        stats.months++;
      }
    } else if (day !== today && !paused) {
      if (streak > 0 && freezes > 0) {
        freezes--;
        frozen = true;
      } else if (streak > 0 && repairs.has(day)) {
        // A streak repair covers the day without using a freeze.
        frozen = true;
      } else if (streak > 0 && Array.from({ length: EARN_BACK_DAYS }, (_, k) => addDays(day, k + 1)).every(fullOn)) {
        // Earned back: the days right after the missed one were all full, so it counts as covered.
        frozen = true;
      } else {
        if (streak > 0) broken = { day, streak };
        streak = 0;
      }
    }

    // Mastery per habit: days on target, and days in a row on target.
    const masteryUps: { habit: HabitId; level: number }[] = [];
    for (const h of metDaily) {
      const before = habitDays.get(h) ?? 0;
      habitDays.set(h, before + 1);
      const up = masteryLevel(before + 1);
      if (up > masteryLevel(before)) {
        masteryUps.push({ habit: h, level: up });
        xp += XP.mastery;
      }
      const r = habitRun.get(h);
      const run = r && daysBetween(r.last, day) === 1 ? r.run + 1 : 1;
      habitRun.set(h, { run, last: day, best: Math.max(run, r?.best ?? 0) });
    }

    const smoke = items.find((c) => c.habit === 'smokeFree');
    if (smoke?.value === 1) smokeRun++;
    else if (day !== today || smoke) smokeRun = 0;
    stats.smokeFree = Math.max(stats.smokeFree, smokeRun);

    const qs = questsFor(day, daily, { level: levelAtStart, occasional, explore: input.exploreOn?.(day) }).map((q) => questProgress(q, f, daily));
    const doneCount = qs.filter((q) => q.done).length;
    xp += doneCount * XP.quest;
    stats.quests += doneCount;
    let chest: Chest | null = null;
    if (qs.length > 0 && doneCount === qs.length) {
      const points = XP.allQuests + 10 * (seed(day, 3) % 7);
      const freeze = seed(day, 4) % 100 < CHEST_FREEZE_CHANCE && freezes < maxFreezes;
      if (freeze) freezes++;
      chest = { points, freeze };
      xp += points;
      stats.perfectDays++;
    }
    xp += input.bonus?.[day] ?? 0;
    xpTotal += xp;
    days.push({ day, daily, full, perfect, frozen, paused, comeback, streak, xp, quests: qs, chest, masteryUps });
  }

  const todayResult = days[days.length - 1] as DayResult;
  const yesterday = days.find((d) => d.day === addDays(today, -1));
  const dayBefore = days.find((d) => d.day === addDays(today, -2));
  let earnBack: RetentionState['earnBack'] = null;
  if (broken && daysBetween(broken.day, today) <= EARN_BACK_DAYS) {
    let run = 0;
    for (let d = addDays(broken.day, 1); d <= today && fullOn(d); d = addDays(d, 1)) run++;
    const daysSince = daysBetween(broken.day, today);
    // Every day since the miss, except today, must already be full for it to still work.
    if (run >= daysSince - 1 && run < EARN_BACK_DAYS) earnBack = { day: broken.day, streak: broken.streak, left: EARN_BACK_DAYS - run };
  }
  const repairable = !!yesterday && !yesterday.full && !yesterday.frozen && !yesterday.paused && !!dayBefore && dayBefore.streak > 0;
  let comebackReady = false;
  if (!todayResult.full && streak === 0 && lastFull !== null) {
    let missed = 0;
    for (let d = addDays(lastFull, 1); d < today; d = addDays(d, 1)) if (!isPaused(pauses, d)) missed++;
    comebackReady = missed >= COMEBACK_GAP;
  }

  // Weeks, and the league ladder over the finished ones.
  const wk = weekStart(today);
  const weeks = new Map<string, DayResult[]>();
  for (const d of days) {
    const w = weekStart(d.day);
    const list = weeks.get(w) ?? [];
    list.push(d);
    weeks.set(w, list);
  }
  const leagueHistory: WeekResult[] = [];
  let tier = 0;
  for (const [start, list] of [...weeks.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const points = list.reduce((s, d) => s + d.xp, 0);
    const counts = new Map<HabitId, number>();
    for (const d of list) {
      const metOnDay = byDay.get(d.day)?.filter((c) => d.daily.includes(c.habit) && meets(c)) ?? [];
      for (const c of metOnDay) counts.set(c.habit, (counts.get(c.habit) ?? 0) + 1);
    }
    const bestEntry = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const result: WeekResult = {
      start,
      points,
      full: list.filter((d) => d.full).length,
      perfect: list.filter((d) => d.perfect).length,
      quests: list.reduce((s, d) => s + d.quests.filter((q) => q.done).length, 0),
      tier,
      move: null,
      bestHabit: bestEntry ? bestEntry[0] : null,
      bestHabitDays: bestEntry ? bestEntry[1] : 0,
      streakEnd: (list[list.length - 1] as DayResult).streak,
    };
    if (start < wk) {
      // A week that was mostly paused, or only partly tracked, never moves you down.
      const pausedDays = list.filter((d) => d.paused).length;
      const partial = list.length < 7;
      if (points >= promoteAt(tier) && tier < LEAGUES.length - 1) {
        tier++;
        result.move = 'up';
      } else if (tier > 0 && points < demoteBelow(tier) && pausedDays < 4 && !partial) {
        tier--;
        result.move = 'down';
      } else {
        result.move = 'stay';
      }
      stats.league = Math.max(stats.league, tier);
    }
    leagueHistory.push(result);
  }
  const thisWeek = leagueHistory.find((w) => w.start === wk);

  const pausedThisWeek = Array.from({ length: 7 }, (_, i) => addDays(wk, i)).filter((d) => isPaused(pauses, d)).length;
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(wk, i);
    const r = days.find((d) => d.day === day);
    return { day, full: !!r?.full, frozen: !!r?.frozen, paused: isPaused(pauses, day), future: day > today };
  });

  const mo = monthOf(today);
  const monthEnd = (() => {
    const d = parseDay(`${mo}-01`);
    d.setMonth(d.getMonth() + 1, 0);
    return dayKey(d);
  })();

  const mastery: HabitMastery[] = [...new Set([...input.daily, ...habitDays.keys()])].map((habit) => {
    const n = habitDays.get(habit) ?? 0;
    const level = masteryLevel(n);
    const run = habitRun.get(habit);
    const current = run && daysBetween(run.last, today) <= 1 ? run.run : 0;
    return { habit, days: n, level, next: MASTERY[level] ?? null, streak: current, best: run?.best ?? 0 };
  });
  stats.mastery = mastery.reduce((m, h) => Math.max(m, h.level), 0);
  stats.bestStreak = best;
  stats.explored = explored.size;

  const level = levelFor(xpTotal);
  return {
    days,
    today: todayResult,
    streak,
    best,
    freezes,
    maxFreezes,
    broken: broken && daysBetween(broken.day, today) <= REPAIR_DAYS ? broken : null,
    atRisk: streak > 0 && !todayResult.full && !todayResult.paused,
    repairable,
    earnBack,
    comebackReady,
    pausedToday: todayResult.paused,
    activePause: pauses.find((p) => p.from <= today && today <= p.to) ?? pauses.find((p) => p.from > today) ?? null,
    xp: xpTotal,
    level,
    rank: rankFor(level.level),
    week: { start: wk, full: weekFull.get(wk) ?? 0, goal: Math.max(1, WEEK_GOAL - pausedThisWeek), points: thisWeek?.points ?? 0, days: weekDays },
    month: { id: mo, full: monthFull.get(mo) ?? 0, goal: MONTH_GOAL, daysLeft: daysBetween(today, monthEnd) },
    league: { tier, points: thisWeek?.points ?? 0, promoteAt: promoteAt(tier), demoteBelow: demoteBelow(tier), history: leagueHistory },
    mastery,
    stats,
  };
}

/** The finished week before this one, for the recap, or null if nothing happened in it. */
export function lastWeek(state: RetentionState): WeekResult | null {
  const prev = addDays(state.week.start, -7);
  const w = state.league.history.find((h) => h.start === prev);
  return w && (w.points > 0 || w.full > 0) ? w : null;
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
  { id: 'perfectCheckIns', chapter: 'food', tiers: [1, 7, 30, 100, 365] },
  { id: 'quests', chapter: 'safety', tiers: [5, 25, 100, 300, 1000] },
  { id: 'perfectDays', chapter: 'money', tiers: [1, 7, 30, 100, 365] },
  { id: 'weeks', chapter: 'fitness', tiers: [1, 4, 12, 26, 52] },
  { id: 'months', chapter: 'sleep', tiers: [1, 3, 6, 12] },
  { id: 'league', chapter: 'safety', tiers: [1, 2, 3, 4, 5, 6] },
  { id: 'mastery', chapter: 'movement', tiers: [1, 2, 3, 4, 5, 6, 7, 8] },
  { id: 'comebacks', chapter: 'you', tiers: [1, 3, 10] },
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

/**
 * Records the daily habits if they changed. A change applies from today; a
 * second change on the same day replaces the first.
 */
export function withDailySet(history: DailySet[], today: string, start: string | null, habits: HabitId[]): DailySet[] {
  const key = (h: HabitId[]) => [...h].sort().join(',');
  const sorted = [...history].sort((a, b) => a.from.localeCompare(b.from));
  const last = sorted[sorted.length - 1];
  if (last && key(last.habits) === key(habits)) return history;
  if (!last) return [{ from: start && start <= today ? start : today, habits }];
  const kept = sorted.filter((h) => h.from !== today);
  const prev = kept[kept.length - 1];
  if (prev && key(prev.habits) === key(habits)) return kept;
  return [...kept, { from: today, habits }];
}

/**
 * Adds a pause of some days from a start day, within the yearly allowance.
 * Returns null when it does not fit or overlaps another pause.
 */
export function withPause(pauses: Pause[], from: string, days: number): Pause[] | null {
  if (days < 1) return null;
  const to = addDays(from, days - 1);
  if (pauses.some((p) => p.from <= to && from <= p.to)) return null;
  const year = Number(from.slice(0, 4));
  const next = [...pauses, { from, to }];
  if (pauseDaysInYear(next, year) > PAUSE_DAYS_PER_YEAR) return null;
  if (to.slice(0, 4) !== from.slice(0, 4) && pauseDaysInYear(next, year + 1) > PAUSE_DAYS_PER_YEAR) return null;
  return next.sort((a, b) => a.from.localeCompare(b.from));
}

/** Ends a pause today: a pause that has not started yet is removed, one under way ends yesterday. */
export function endPause(pauses: Pause[], today: string): Pause[] {
  return pauses
    .map((p) => {
      if (p.from > today) return null;
      if (p.to < today) return p;
      return p.from === today ? null : { from: p.from, to: addDays(today, -1) };
    })
    .filter((p): p is Pause => p !== null);
}

/** What the user has already been shown a celebration for. */
export interface Celebrated {
  level: number;
  streak: number;
  badges: Partial<Record<keyof Stats, number>>;
  /** Highest league shown. */
  league?: number;
  /** Mastery level shown per habit. */
  mastery?: Partial<Record<HabitId, number>>;
  /** Highest journey day whose newly opened features were shown. */
  journey?: number;
}

export type Celebration =
  | { kind: 'level'; level: number; rank: Rank; newRank: boolean }
  | { kind: 'streak'; days: number }
  | { kind: 'league'; tier: number }
  | { kind: 'mastery'; habit: HabitId; level: number }
  | { kind: 'badge'; badge: BadgeState };

/** Celebrations not shown yet, biggest news first. */
export function pendingCelebrations(state: RetentionState, badges: BadgeState[], seen: Celebrated): Celebration[] {
  const out: Celebration[] = [];
  const milestone = [...STREAK_MILESTONES].reverse().find((m) => state.streak >= m);
  if (milestone && milestone > seen.streak) out.push({ kind: 'streak', days: milestone });
  if (state.league.tier > (seen.league ?? 0)) out.push({ kind: 'league', tier: state.league.tier });
  if (state.level.level > seen.level) {
    const newRank = rankFor(state.level.level) !== rankFor(Math.max(1, seen.level));
    out.push({ kind: 'level', level: state.level.level, rank: state.rank, newRank });
  }
  for (const m of state.mastery) if (m.level > (seen.mastery?.[m.habit] ?? 0)) out.push({ kind: 'mastery', habit: m.habit, level: m.level });
  for (const b of badges) if (b.tier > (seen.badges[b.def.id] ?? 0)) out.push({ kind: 'badge', badge: b });
  return out;
}

/** The record after everything now earned has been shown. Nothing already shown goes down. */
export function celebratedNow(state: RetentionState, badges: BadgeState[], seen?: Celebrated | null): Celebrated {
  const milestone = [...STREAK_MILESTONES].reverse().find((m) => state.streak >= m) ?? 0;
  const badgeTiers: Partial<Record<keyof Stats, number>> = { ...(seen?.badges ?? {}) };
  for (const b of badges) badgeTiers[b.def.id] = Math.max(badgeTiers[b.def.id] ?? 0, b.tier);
  const mastery: Partial<Record<HabitId, number>> = { ...(seen?.mastery ?? {}) };
  for (const m of state.mastery) mastery[m.habit] = Math.max(mastery[m.habit] ?? 0, m.level);
  return {
    level: Math.max(seen?.level ?? 1, state.level.level),
    streak: milestone,
    badges: badgeTiers,
    league: Math.max(seen?.league ?? 0, state.league.tier),
    mastery,
    // The journey day is set where its unlocks are shown; here it only carries over.
    ...(seen?.journey !== undefined ? { journey: seen.journey } : {}),
  };
}
