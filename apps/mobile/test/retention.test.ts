/**
 * The retention rules: streak and freezes, points and levels, quests and
 * milestones, all worked out again from the check-ins.
 */
import { describe, expect, it } from 'vitest';
import { addDays } from '../src/tracking/habits';
import type { CheckIn, HabitId } from '../src/tracking/habits';
import { badgesFor, celebratedNow, computeRetention, levelFor, pendingCelebrations, questsFor, withAction, xpForLevel, XP } from '../src/retention/engine';
import type { Activity } from '../src/retention/engine';

const TODAY = '2026-12-16';
const DAILY: HabitId[] = ['sleep', 'activity'];

/** Full days ending at `end`, going back `n` days. */
function full(n: number, end = TODAY, at = ''): CheckIn[] {
  return Array.from({ length: n }, (_, i) => addDays(end, -i)).flatMap((day) => DAILY.map((habit) => ({ day, habit, value: 1, at })));
}

function run(checkIns: CheckIn[], activity: Activity = {}, start: string | null = null, meets = () => false) {
  return computeRetention({ checkIns, daily: DAILY, meets, activity, start, today: TODAY });
}

describe('streak', () => {
  it('counts full days in a row and holds while today is open', () => {
    expect(run(full(5)).streak).toBe(5);
    const open = run(full(5, addDays(TODAY, -1)));
    expect(open.streak).toBe(5);
    expect(open.atRisk).toBe(true);
  });

  it('only counts days with every daily habit', () => {
    const half = full(3).filter((c) => !(c.day === addDays(TODAY, -1) && c.habit === 'sleep'));
    expect(run(half).streak).toBe(1);
  });

  it('earns a freeze every 7 days and spends it on a missed day', () => {
    const before = full(7, addDays(TODAY, -3));
    const after = full(2);
    const r = run([...before, ...after]);
    expect(r.streak).toBe(9);
    expect(r.days.find((d) => d.day === addDays(TODAY, -2))?.frozen).toBe(true);
    expect(r.freezes).toBe(0);
  });

  it('breaks without a freeze, and back-filling the missed day repairs it', () => {
    const gap = [...full(3, addDays(TODAY, -2)), ...full(1)];
    expect(run(gap).streak).toBe(1);
    const yesterdayOpen = run(full(3, addDays(TODAY, -2)));
    expect(yesterdayOpen.repairable).toBe(true);
    expect(run([...gap, ...full(1, addDays(TODAY, -1))]).streak).toBe(5);
  });
});

describe('points and levels', () => {
  it('starts level 2 at 100 points and grows each level', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(250);
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toEqual({ level: 2, into: 0, span: 150 });
  });

  it('gives points for check-ins, targets and the check-in quest', () => {
    const r = run(full(1), {}, null, () => true);
    // Two check-ins, two targets, the log-all and target quests at least.
    expect(r.today.xp).toBeGreaterThanOrEqual(2 * XP.checkIn + 2 * XP.target + 2 * XP.quest);
  });

  it('is the same however often it is worked out', () => {
    const a = run(full(20), { [TODAY]: ['lever'] });
    const b = run(full(20), { [TODAY]: ['lever'] });
    expect(a.xp).toBe(b.xp);
  });
});

describe('quests', () => {
  it('gives each day three quests: check in, a target and a page', () => {
    const q = questsFor(TODAY, DAILY);
    expect(q).toHaveLength(3);
    expect(q[0]?.kind).toBe('logAll');
    expect(q[2]?.kind).toBe('explore');
    expect(questsFor(TODAY, DAILY)).toEqual(q);
  });

  it('completes the explore quest when its page was opened', () => {
    const q = questsFor(TODAY, DAILY)[2];
    const r = run([], { [TODAY]: [q?.action as 'lever'] });
    expect(r.today.quests[2]?.done).toBe(true);
  });

  it('keeps the activity record short', () => {
    const old = withAction({}, '2024-01-01', 'lever');
    expect(Object.keys(withAction(old, TODAY, 'causes'))).toEqual([TODAY]);
    const once = withAction({}, TODAY, 'causes');
    expect(withAction(once, TODAY, 'causes')).toBe(once);
  });
});

describe('milestones', () => {
  it('celebrates each new tier once', () => {
    const r = run(full(7));
    const badges = badgesFor(r.stats, false);
    const first = pendingCelebrations(r, badges, { level: 1, streak: 0, badges: {} });
    expect(first.some((c) => c.kind === 'streak' && c.days === 7)).toBe(true);
    expect(first.some((c) => c.kind === 'badge' && c.badge.def.id === 'bestStreak')).toBe(true);
    expect(pendingCelebrations(r, badges, celebratedNow(r, badges))).toEqual([]);
  });

  it('hides the smoke-free milestone from people who never smoked', () => {
    const r = run(full(3));
    expect(badgesFor(r.stats, false).some((b) => b.def.id === 'smokeFree')).toBe(false);
    expect(badgesFor(r.stats, true).some((b) => b.def.id === 'smokeFree')).toBe(true);
  });
});
