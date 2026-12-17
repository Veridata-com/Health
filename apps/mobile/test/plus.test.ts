/**
 * Vitalic Plus rules: Drops earned and spent, the weekly Peek and its
 * expiry, freezes by plan, the Plus streak repair, the weekly re-score for
 * free users, when the Plus page opens by itself, and prices.
 */
import { describe, expect, it } from 'vitest';
import { estimateDayFor } from '../src/plus/rescore';
import { FALLBACK_PLANS, weeklyPrice, yearlySaving } from '../src/plus/pricing';
import { planQuests } from '../src/plus/plan';
import { NO_MOMENTS, pickTrigger, showResultCard, withResultSeen, withShown } from '../src/plus/triggers';
import type { PlusMoments, TriggerContext } from '../src/plus/triggers';
import {
  boughtFreezeDays,
  canBuyFreeze,
  canRepair,
  DROPS,
  dropsBalance,
  dropsEarned,
  FREEZE_COST,
  isPeeked,
  PEEK_COST,
  peekOffer,
  peekSpend,
  repairAvailable,
} from '../src/retention/drops';
import type { Spend } from '../src/retention/drops';
import { computeRetention, MAX_FREEZES, PLUS_MAX_FREEZES } from '../src/retention/engine';
import type { RetentionInput } from '../src/retention/engine';
import { addDays } from '../src/tracking/habits';
import type { CheckIn, HabitId } from '../src/tracking/habits';

const TODAY = '2026-12-16'; // a Wednesday
const MONDAY = '2026-12-14';
const DAILY: HabitId[] = ['sleep', 'activity'];

function full(n: number, end = TODAY): CheckIn[] {
  return Array.from({ length: n }, (_, i) => addDays(end, -i)).flatMap((day) => DAILY.map((habit) => ({ day, habit, value: 1, at: '' })));
}

function run(checkIns: CheckIn[], extra: Partial<RetentionInput> = {}) {
  return computeRetention({ checkIns, daily: DAILY, meets: () => false, activity: {}, start: null, today: TODAY, ...extra });
}

describe('drops', () => {
  it('earns per full day and per 7 days of streak', () => {
    const r = run(full(7));
    const quests = r.days.reduce((n, d) => n + d.quests.filter((q) => q.done).length, 0);
    expect(dropsEarned(r)).toBe(7 * DROPS.fullDay + DROPS.streakWeek + quests * DROPS.quest);
  });

  it('earns for chests and league promotions', () => {
    const r = run(full(2), { meets: () => true, activity: { [TODAY]: ['lever', 'whatIf', 'causes', 'sources', 'progress'], [addDays(TODAY, -1)]: ['lever', 'whatIf', 'causes', 'sources', 'progress'] } });
    const chests = r.days.filter((d) => d.chest).length;
    expect(chests).toBeGreaterThan(0);
    const quests = r.days.reduce((n, d) => n + d.quests.filter((q) => q.done).length, 0);
    expect(dropsEarned(r)).toBe(2 * DROPS.fullDay + chests * DROPS.chest + quests * DROPS.quest);
    const promoted = { days: [], league: { history: [{ move: 'up' }, { move: 'stay' }, { move: 'up' }] } } as unknown as Parameters<typeof dropsEarned>[0];
    expect(dropsEarned(promoted)).toBe(2 * DROPS.promotion);
  });

  it('takes Drops back when a check-in goes, and never shows a negative balance', () => {
    const a = run(full(3));
    const b = run(full(3).filter((c) => c.day !== TODAY));
    const questsToday = a.today.quests.filter((q) => q.done).length - b.today.quests.filter((q) => q.done).length;
    expect(dropsEarned(b)).toBe(dropsEarned(a) - DROPS.fullDay - questsToday * DROPS.quest);
    const spends: Spend[] = [{ kind: 'freeze', day: TODAY, cost: FREEZE_COST }];
    expect(dropsBalance(150, spends)).toBe(50);
    expect(dropsBalance(20, spends)).toBe(0);
  });

  it('sells a freeze only with enough Drops and below the cap', () => {
    expect(canBuyFreeze(FREEZE_COST, 0, MAX_FREEZES)).toBe(true);
    expect(canBuyFreeze(FREEZE_COST - 1, 0, MAX_FREEZES)).toBe(false);
    expect(canBuyFreeze(500, MAX_FREEZES, MAX_FREEZES)).toBe(false);
    expect(canBuyFreeze(500, MAX_FREEZES, PLUS_MAX_FREEZES)).toBe(true);
  });

  it('adds a bought freeze on its day, within the cap', () => {
    const spends: Spend[] = [
      { kind: 'freeze', day: TODAY, cost: FREEZE_COST },
      { kind: 'freeze', day: TODAY, cost: FREEZE_COST },
      { kind: 'freeze', day: TODAY, cost: FREEZE_COST },
    ];
    expect(run(full(1), { boughtFreezes: boughtFreezeDays(spends.slice(0, 1)) }).freezes).toBe(1);
    expect(run(full(1), { boughtFreezes: boughtFreezeDays(spends) }).freezes).toBe(MAX_FREEZES);
    expect(run(full(1), { boughtFreezes: boughtFreezeDays(spends), maxFreezes: PLUS_MAX_FREEZES }).freezes).toBe(3);
  });
});

describe('freezes by plan', () => {
  it('holds 2 on the free plan and 5 with Plus', () => {
    const long = full(70);
    const free = run(long);
    const plus = run(long, { maxFreezes: PLUS_MAX_FREEZES });
    expect(free.freezes).toBe(MAX_FREEZES);
    expect(free.maxFreezes).toBe(MAX_FREEZES);
    expect(plus.freezes).toBe(PLUS_MAX_FREEZES);
    expect(plus.maxFreezes).toBe(PLUS_MAX_FREEZES);
  });
});

describe('streak repair', () => {
  const gap = [...full(5, addDays(TODAY, -2)), ...full(1)];

  it('names the day a streak broke', () => {
    const r = run(gap);
    expect(r.streak).toBe(1);
    expect(r.broken).toEqual({ day: addDays(TODAY, -1), streak: 5 });
  });

  it('covers the missed day so the streak carries on', () => {
    const r = run(gap, { repairs: [addDays(TODAY, -1)] });
    expect(r.streak).toBe(6);
    expect(r.broken).toBeNull();
    expect(r.days.find((d) => d.day === addDays(TODAY, -1))?.frozen).toBe(true);
  });

  it('gives Plus one free repair a calendar month', () => {
    expect(repairAvailable([], TODAY, false)).toBe(false);
    expect(repairAvailable([], TODAY, true)).toBe(true);
    expect(repairAvailable([{ day: '2026-12-02', at: '2026-12-03' }], TODAY, true)).toBe(false);
    expect(repairAvailable([{ day: '2026-11-29', at: '2026-11-30' }], TODAY, true)).toBe(true);
    expect(canRepair(run(gap), [], TODAY, true)).toBe(true);
    expect(canRepair(run(full(3)), [], TODAY, true)).toBe(false);
  });

  it('forgets a break older than a few days', () => {
    const old = [...full(5, addDays(TODAY, -10)), ...full(9)];
    expect(run(old).broken).toBeNull();
  });
});

describe('peek', () => {
  const now = new Date('2026-12-16T12:00:00Z');

  it('is offered once a week to free users with enough Drops, never to Plus', () => {
    expect(peekOffer({ isPlus: true, balance: 999, spends: [], today: TODAY })).toBe('none');
    expect(peekOffer({ isPlus: false, balance: PEEK_COST, spends: [], today: TODAY })).toBe('available');
    expect(peekOffer({ isPlus: false, balance: PEEK_COST - 1, spends: [], today: TODAY })).toBe('short');
    const used = [peekSpend('quest:sleep', MONDAY, now)];
    expect(peekOffer({ isPlus: false, balance: 999, spends: used, today: TODAY })).toBe('used');
    expect(peekOffer({ isPlus: false, balance: 999, spends: used, today: addDays(MONDAY, 7) })).toBe('available');
  });

  it('shows the peeked number for 24 hours and only that one', () => {
    const spends = [peekSpend('quest:sleep', TODAY, now)];
    expect(isPeeked(spends, 'quest:sleep', new Date('2026-12-17T11:59:00Z'))).toBe(true);
    expect(isPeeked(spends, 'quest:sleep', new Date('2026-12-17T12:01:00Z'))).toBe(false);
    expect(isPeeked(spends, 'lever:sleep', now)).toBe(false);
    expect(spends[0]?.cost).toBe(PEEK_COST);
  });
});

describe('weekly re-score', () => {
  it('scores Plus from today', () => {
    expect(estimateDayFor(TODAY, true, '2026-11-01')).toBe(TODAY);
  });

  it('scores free users from the last recap day (Monday)', () => {
    expect(estimateDayFor(TODAY, false, '2026-11-01')).toBe(MONDAY);
    expect(estimateDayFor(MONDAY, false, '2026-11-01')).toBe(MONDAY);
    expect(estimateDayFor('2026-12-20', false, '2026-11-01')).toBe(MONDAY);
    expect(estimateDayFor('2026-12-21', false, '2026-11-01')).toBe('2026-12-21');
  });

  it('never goes back before tracking started', () => {
    expect(estimateDayFor(TODAY, false, '2026-12-15')).toBe('2026-12-15');
    expect(estimateDayFor(TODAY, false, TODAY)).toBe(TODAY);
    expect(estimateDayFor(TODAY, false, null)).toBe(MONDAY);
  });
});

describe('plus triggers', () => {
  const seen: PlusMoments = withResultSeen(NO_MOMENTS, '2026-12-01');
  const ctx = (over: Partial<TriggerContext> = {}): TriggerContext => ({ isPlus: false, today: TODAY, moments: seen, loggedDays: 2, trendReady: false, worthCount: 3, ...over });
  const day7 = { kind: 'celebrationClosed', celebration: 'streak7' } as const;
  const league = { kind: 'celebrationClosed', celebration: 'league' } as const;

  it('fires after the 7-day streak and a promotion close', () => {
    expect(pickTrigger(day7, ctx())).toBe('day7');
    expect(pickTrigger(league, ctx())).toBe('league');
  });

  it('fires on opening the app for the first trend, then after 5 logged days', () => {
    expect(pickTrigger({ kind: 'open' }, ctx())).toBeNull();
    expect(pickTrigger({ kind: 'open' }, ctx({ trendReady: true }))).toBe('day3');
    expect(pickTrigger({ kind: 'open' }, ctx({ loggedDays: 5 }))).toBe('fiveDays');
    expect(pickTrigger({ kind: 'open' }, ctx({ loggedDays: 5, worthCount: 0 }))).toBeNull();
  });

  it('fires each trigger once', () => {
    const after = withShown(seen, 'day7', '2026-12-10');
    expect(pickTrigger(day7, ctx({ moments: after }))).toBeNull();
    expect(pickTrigger(league, ctx({ moments: after }))).toBe('league');
  });

  it('opens at most one a day', () => {
    const today = withShown(seen, 'day3', TODAY);
    expect(pickTrigger(day7, ctx({ moments: today }))).toBeNull();
    expect(pickTrigger(day7, ctx({ moments: today, today: addDays(TODAY, 1) }))).toBe('day7');
  });

  it('never fires for Plus, before the result was seen, or from a day lock', () => {
    expect(pickTrigger(day7, ctx({ isPlus: true }))).toBeNull();
    expect(pickTrigger(day7, ctx({ moments: NO_MOMENTS }))).toBeNull();
    expect(pickTrigger({ kind: 'lock' }, ctx({ trendReady: true, loggedDays: 9 }))).toBeNull();
  });

  it('keeps the first day the result was seen', () => {
    expect(withResultSeen(seen, TODAY).resultSeen).toBe('2026-12-01');
  });

  it('shows the soft result card to free users until it is closed', () => {
    expect(showResultCard(false, seen)).toBe(true);
    expect(showResultCard(true, seen)).toBe(false);
    expect(showResultCard(false, { ...seen, cardClosed: TODAY })).toBe(false);
  });
});

describe('pricing', () => {
  it('shows the yearly price per week rounded down, and the saving', () => {
    expect(weeklyPrice(FALLBACK_PLANS.yearly)).toBe(1.15);
    expect(yearlySaving(FALLBACK_PLANS.yearly, FALLBACK_PLANS.monthly)).toBe(50);
    expect(FALLBACK_PLANS.monthly.intro?.price).toBe(0.99);
  });
});

describe('personal plan', () => {
  it('puts the top change first, then the habits worth most', () => {
    const worths = { sleep: { kind: 'reach' as const, p10: 0.1, p50: 0.2, p90: 0.3 }, activity: { kind: 'reach' as const, p10: 0.5, p50: 1, p90: 1.5 } };
    expect(planQuests(DAILY, worths, new Set(), null).map((q) => q.habit)).toEqual(['activity', 'sleep']);
    const plan = planQuests(DAILY, worths, new Set<HabitId>(['sleep']), 'sleepDuration');
    expect(plan.map((q) => q.habit)).toEqual(['sleep', 'activity']);
    expect(plan[0]?.done).toBe(true);
  });
});
