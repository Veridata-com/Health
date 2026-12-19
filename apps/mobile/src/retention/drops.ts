/**
 * Drops, the currency you spend. Like points, the Drops earned are worked
 * out again from the history every time, so a removed check-in takes its
 * Drops back and a restored backup gives the same balance. What was spent
 * is a short log kept in settings (`dropsSpent`).
 *
 * Earning: each quest done, each rank task proven, a full day, a quest chest, every seven days of a
 * streak and a league promotion. Spending: a streak freeze (within the cap of the plan),
 * and for free users one Peek a week, which shows one hidden years number
 * for a day.
 */
import { addDays, daysBetween } from '../tracking/habits';
import { monthOf, weekStart } from './engine';
import type { RetentionState } from './engine';
import { TASK_DROPS } from '../ranks/tasks';

export const DROPS = {
  quest: 5,
  fullDay: 5,
  chest: 10,
  streakWeek: 20,
  promotion: 25,
} as const;

/** What a streak freeze costs. */
export const FREEZE_COST = 100;
/** What a Peek costs. */
export const PEEK_COST = 50;
/** How long a peeked number stays shown. */
export const PEEK_HOURS = 24;

export type Spend =
  | { kind: 'freeze'; day: string; cost: number }
  | { kind: 'peek'; day: string; cost: number; key: string; until: string }
  /** A gift of Drops, such as the Plus welcome; its cost is the Drops given, below zero. */
  | { kind: 'gift'; day: string; cost: number }
  /** Drops earned caring for Nunio; like a gift, its cost is below zero. */
  | { kind: 'care'; day: string; cost: number };

/** The Plus welcome gift. */
export const WELCOME_GIFT = { drops: 100, freezes: 2 } as const;

/** The spends that give the welcome gift: Drops, and freezes that cost nothing. */
export function welcomeGift(day: string): Spend[] {
  return [{ kind: 'gift', day, cost: -WELCOME_GIFT.drops }, ...Array.from({ length: WELCOME_GIFT.freezes }, () => ({ kind: 'freeze' as const, day, cost: 0 }))];
}

/** Drops earned from the start to today. */
export function dropsEarned(state: Pick<RetentionState, 'days' | 'league'>, tasksDone = 0): number {
  let n = tasksDone * TASK_DROPS;
  for (const d of state.days) {
    n += d.quests.filter((q) => q.done).length * DROPS.quest;
    if (d.full) n += DROPS.fullDay;
    if (d.chest) n += DROPS.chest;
    if (d.full && d.streak > 0 && d.streak % 7 === 0) n += DROPS.streakWeek;
  }
  n += state.league.history.filter((w) => w.move === 'up').length * DROPS.promotion;
  return n;
}

/** Drops earned on one day, for the burst at the end of a check-in. */
export function dropsOnDay(state: Pick<RetentionState, 'days'>, day: string, tasksDone = 0): number {
  const d = state.days.find((x) => x.day === day);
  let n = tasksDone * TASK_DROPS;
  if (!d) return n;
  n += d.quests.filter((q) => q.done).length * DROPS.quest;
  if (d.full) n += DROPS.fullDay;
  if (d.chest) n += DROPS.chest;
  if (d.full && d.streak > 0 && d.streak % 7 === 0) n += DROPS.streakWeek;
  return n;
}

export function dropsSpent(spends: Spend[]): number {
  return spends.reduce((s, x) => s + x.cost, 0);
}

/** Drops left; never below zero, even after a check-in was removed. */
export function dropsBalance(earned: number, spends: Spend[]): number {
  return Math.max(0, earned - dropsSpent(spends));
}

/** Days a freeze was bought, for the retention engine. */
export function boughtFreezeDays(spends: Spend[]): string[] {
  return spends.filter((s) => s.kind === 'freeze').map((s) => s.day);
}

export function canBuyFreeze(balance: number, freezes: number, maxFreezes: number): boolean {
  return balance >= FREEZE_COST && freezes < maxFreezes;
}

/** The Peek used in the week of a day, if any. */
export function peekThisWeek(spends: Spend[], today: string): Extract<Spend, { kind: 'peek' }> | null {
  const from = weekStart(today);
  const to = addDays(from, 6);
  return (spends.find((s) => s.kind === 'peek' && s.day >= from && s.day <= to) as Extract<Spend, { kind: 'peek' }> | undefined) ?? null;
}

export type PeekOffer = 'none' | 'available' | 'short' | 'used';

/**
 * Whether a free user can peek now: Plus members never see the offer,
 * one a week, and only with enough Drops ('short' says how to get there).
 */
export function peekOffer({ isPlus, balance, spends, today }: { isPlus: boolean; balance: number; spends: Spend[]; today: string }): PeekOffer {
  if (isPlus) return 'none';
  if (peekThisWeek(spends, today)) return 'used';
  return balance >= PEEK_COST ? 'available' : 'short';
}

/** The record of a Peek bought now for a number. */
export function peekSpend(key: string, today: string, now: Date): Spend {
  return { kind: 'peek', day: today, cost: PEEK_COST, key, until: new Date(now.getTime() + PEEK_HOURS * 3_600_000).toISOString() };
}

/** Whether a number is peeked at this moment. */
export function isPeeked(spends: Spend[], key: string, now: Date): boolean {
  return spends.some((s) => s.kind === 'peek' && s.key === key && new Date(s.until).getTime() > now.getTime());
}

/** A streak repair: the missed day it covers and the day it was used. */
export interface Repair {
  day: string;
  at: string;
}

/** Plus members get one free streak repair a calendar month. */
export function repairAvailable(repairs: Repair[], today: string, isPlus: boolean): boolean {
  return isPlus && !repairs.some((r) => monthOf(r.at) === monthOf(today));
}

/** Whether the streak can be repaired now: something broke lately, and a repair is left. */
export function canRepair(state: Pick<RetentionState, 'broken'>, repairs: Repair[], today: string, isPlus: boolean): boolean {
  return !!state.broken && daysBetween(state.broken.day, today) >= 1 && repairAvailable(repairs, today, isPlus);
}

/** Parses a JSON log from settings, keeping only well-formed entries. */
export function parseSpends(raw: string | null): Spend[] {
  try {
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v.filter((s) => s && typeof s === 'object' && typeof s.day === 'string' && typeof s.cost === 'number') as Spend[]) : [];
  } catch {
    return [];
  }
}

export function parseRepairs(raw: string | null): Repair[] {
  try {
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v.filter((r) => r && typeof r.day === 'string' && typeof r.at === 'string') as Repair[]) : [];
  } catch {
    return [];
  }
}
