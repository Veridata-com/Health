/**
 * The retention rules: streak and freezes, points and levels, quests and
 * milestones, all worked out again from the check-ins.
 */
import { describe, expect, it } from 'vitest';
import { addDays } from '../src/tracking/habits';
import type { CheckIn, HabitId } from '../src/tracking/habits';
import {
  badgesFor,
  celebratedNow,
  computeRetention,
  COMEBACK_GAP,
  dailyOn,
  demoteBelow,
  endPause,
  lastWeek,
  levelFor,
  MAX_FREEZES,
  onTime,
  PAUSE_DAYS_PER_YEAR,
  pauseDaysInYear,
  pendingCelebrations,
  promoteAt,
  questsFor,
  rankFor,
  weekStart,
  withAction,
  withDailySet,
  withPause,
  xpForLevel,
  XP,
} from '../src/retention/engine';
import type { Activity, DailySet, Pause } from '../src/retention/engine';

const TODAY = '2026-12-16';
const DAILY: HabitId[] = ['sleep', 'activity'];

/** Full days ending at `end`, going back `n` days. */
function full(n: number, end = TODAY, at = ''): CheckIn[] {
  return Array.from({ length: n }, (_, i) => addDays(end, -i)).flatMap((day) => DAILY.map((habit) => ({ day, habit, value: 1, at })));
}

function run(checkIns: CheckIn[], activity: Activity = {}, start: string | null = null, meets = () => false, extra: { pauses?: Pause[]; dailyHistory?: DailySet[] } = {}) {
  return computeRetention({ checkIns, daily: DAILY, meets, activity, start, today: TODAY, ...extra });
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

  it('earns a broken streak back with two full days right after the miss', () => {
    // 3 full days, a miss three days ago, then yesterday full: one more day to go.
    const start = full(3, addDays(TODAY, -3));
    const halfway = run([...start, ...full(1, addDays(TODAY, -1))]);
    expect(halfway.streak).toBe(1);
    expect(halfway.earnBack).toEqual({ day: addDays(TODAY, -2), streak: 3, left: 1 });
    // Today full too: the missed day counts as covered and the streak runs on.
    const earned = run([...start, ...full(2)]);
    expect(earned.streak).toBe(5);
    expect(earned.days.find((d) => d.day === addDays(TODAY, -2))?.frozen).toBe(true);
    expect(earned.earnBack).toBeNull();
    // A second missed day ends the chance.
    expect(run([...full(3, addDays(TODAY, -3)), ...full(1)]).earnBack).toBeNull();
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

describe('edge cases', () => {
  it('judges each day by the habits that applied then', () => {
    // Smoke-free was a daily habit until 5 days ago, when the person quit for good.
    const history: DailySet[] = [
      { from: '2026-11-01', habits: [...DAILY, 'smokeFree'] },
      { from: addDays(TODAY, -4), habits: DAILY },
    ];
    expect(dailyOn(history, DAILY, addDays(TODAY, -10))).toContain('smokeFree');
    expect(dailyOn(history, DAILY, TODAY)).toEqual(DAILY);
    const withSmoke = (n: number, end: string): CheckIn[] => Array.from({ length: n }, (_, i) => ({ day: addDays(end, -i), habit: 'smokeFree' as HabitId, value: 1, at: '' }));
    const old = [...full(5, addDays(TODAY, -5)), ...withSmoke(5, addDays(TODAY, -5))];
    const r = run([...old, ...full(5)], {}, null, () => false, { dailyHistory: history });
    expect(r.streak).toBe(10);
    // Without the history, the old days would miss nothing either, but without smoke-free logs they would break.
    const broken = run([...full(5, addDays(TODAY, -5)), ...full(5)], {}, null, () => false, { dailyHistory: history });
    expect(broken.streak).toBe(5);
  });

  it('records a change of daily habits from today, once', () => {
    const first = withDailySet([], TODAY, '2026-12-01', DAILY);
    expect(first).toEqual([{ from: '2026-12-01', habits: DAILY }]);
    expect(withDailySet(first, TODAY, '2026-12-01', [...DAILY].reverse())).toBe(first);
    const changed = withDailySet(first, TODAY, '2026-12-01', ['sleep']);
    expect(changed).toHaveLength(2);
    // Changing back the same day removes the change.
    expect(withDailySet(changed, TODAY, '2026-12-01', DAILY)).toEqual(first);
  });

  it('lets a late check-in repair yesterday but not fill in last month', () => {
    expect(onTime({ day: '2026-12-10', habit: 'sleep', value: 7, at: '2026-12-12T09:00:00' })).toBe(true);
    expect(onTime({ day: '2026-12-01', habit: 'sleep', value: 7, at: '2026-12-16T09:00:00' })).toBe(false);
    const late = full(20, addDays(TODAY, -1), `${TODAY}T09:00:00`);
    const r = run([...late, ...full(1)]);
    // Yesterday and the day before were logged in time; older days were not.
    expect(r.streak).toBe(3);
    expect(r.stats.checkIns).toBe(6);
  });

  it('ignores check-ins dated after today', () => {
    const r = run([...full(3), ...full(2, addDays(TODAY, 2))]);
    expect(r.streak).toBe(3);
  });

  it('keeps the streak through a pause without using a freeze', () => {
    const pauses: Pause[] = [{ from: addDays(TODAY, -6), to: addDays(TODAY, -3) }];
    const r = run([...full(8, addDays(TODAY, -7)), ...full(2, addDays(TODAY, -1)), ...full(1)], {}, null, () => false, { pauses });
    expect(r.streak).toBe(11);
    expect(r.freezes).toBe(1);
    expect(r.days.some((d) => d.frozen)).toBe(false);
  });

  it('keeps pauses within the yearly allowance and ends them cleanly', () => {
    const one = withPause([], TODAY, 10) as Pause[];
    expect(one).toEqual([{ from: TODAY, to: addDays(TODAY, 9) }]);
    expect(withPause(one, addDays(TODAY, 5), 2)).toBeNull();
    expect(withPause([], '2026-06-01', PAUSE_DAYS_PER_YEAR + 1)).toBeNull();
    expect(pauseDaysInYear(one, 2026)).toBe(10);
    expect(pauseDaysInYear(one, 2027)).toBe(0);
    expect(endPause(one, TODAY)).toEqual([]);
    expect(endPause(one, addDays(TODAY, 3))).toEqual([{ from: TODAY, to: addDays(TODAY, 2) }]);
  });

  it('pays a comeback bonus on the first full day after a break', () => {
    const before = full(2, addDays(TODAY, -10));
    const waiting = run(before);
    expect(waiting.comebackReady).toBe(true);
    const back = run([...before, ...full(1)]);
    expect(back.today.comeback).toBe(true);
    expect(back.stats.comebacks).toBe(1);
    // A short gap is not a comeback.
    const short = run([...full(2, addDays(TODAY, -COMEBACK_GAP)), ...full(1)]);
    expect(short.today.comeback).toBe(false);
  });

  it('pays the perfect check-in bonus only when every target is met', () => {
    const all = run(full(1), {}, null, () => true);
    const none = run(full(1));
    expect(all.today.perfect).toBe(true);
    expect(none.today.perfect).toBe(false);
    expect(all.today.xp - none.today.xp).toBeGreaterThanOrEqual(2 * XP.target + XP.perfect);
  });

  it('never holds more than the most freezes', () => {
    const r = run(full(60), Object.fromEntries(Array.from({ length: 60 }, (_, i) => [addDays(TODAY, -i), ['lever', 'whatIf', 'causes', 'sources', 'progress']])), null, () => true);
    expect(r.freezes).toBeLessThanOrEqual(MAX_FREEZES);
  });

  it('opens the reward chest once all quests are done, the same way every time', () => {
    const acts: Activity = { [TODAY]: ['lever', 'whatIf', 'causes', 'sources', 'progress'] };
    const a = run(full(1), acts, null, () => true);
    const b = run(full(1), acts, null, () => true);
    expect(a.today.chest).not.toBeNull();
    expect(a.today.chest).toEqual(b.today.chest);
    expect(a.today.chest?.points).toBeGreaterThanOrEqual(XP.allQuests);
  });
});

describe('quests over time', () => {
  it('never gives the same page two days in a row', () => {
    for (let i = 0; i < 60; i++) {
      const a = questsFor(addDays(TODAY, -i), DAILY)[2]?.action;
      const b = questsFor(addDays(TODAY, -i - 1), DAILY)[2]?.action;
      expect(a).not.toBe(b);
    }
  });

  it('hands an explore quest on to a page that is open', () => {
    for (let i = 0; i < 10; i++) {
      const day = addDays(TODAY, -i);
      const action = questsFor(day, DAILY, { explore: ['lever', 'sources'] })[2]?.action;
      expect(['lever', 'sources']).toContain(action);
      const open = questsFor(day, DAILY)[2]?.action;
      if (open === 'lever' || open === 'sources') expect(action).toBe(open);
    }
  });

  it('adds harder targets at higher levels and a weigh-in on Mondays', () => {
    const kinds = (level: number) => new Set(Array.from({ length: 80 }, (_, i) => questsFor(addDays(TODAY, -i), DAILY, { level })[1]?.kind));
    expect(kinds(1).has('perfect')).toBe(false);
    expect(kinds(10).has('perfect')).toBe(true);
    const monday = weekStart(TODAY);
    expect(questsFor(monday, DAILY, { occasional: ['weight'] })[1]?.kind).toBe('weighIn');
    expect(questsFor(monday, DAILY)[1]?.kind).not.toBe('weighIn');
  });
});

describe('league and mastery', () => {
  it('moves up after a strong week and down after a weak one, never below the first league', () => {
    expect(promoteAt(0)).toBeLessThan(promoteAt(1));
    expect(demoteBelow(0)).toBe(0);
    const start = addDays(weekStart(TODAY), -21);
    const acts: Activity = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [addDays(start, i), ['lever', 'whatIf', 'causes', 'sources', 'progress']]));
    const strong = run(full(14, addDays(start, 13)), acts, start, () => true);
    const [w1, w2, w3] = strong.league.history;
    expect(w1?.move).toBe('up');
    expect(w2?.move).toBe('up');
    // The third week had nothing logged.
    expect(w3?.move).toBe('down');
    expect(strong.stats.league).toBe(2);
    // Nothing happened last week, so there is no recap for it.
    expect(lastWeek(strong)).toBeNull();
    expect(lastWeek(run(full(10)))?.start).toBe(addDays(weekStart(TODAY), -7));
  });

  it('counts days on target per habit and the run of them', () => {
    const r = run(full(8), {}, null, () => true);
    const sleep = r.mastery.find((m) => m.habit === 'sleep');
    expect(sleep?.days).toBe(8);
    expect(sleep?.level).toBe(2);
    expect(sleep?.streak).toBe(8);
  });

  it('names a rank every five levels', () => {
    expect(rankFor(1)).toBe('starter');
    expect(rankFor(6)).toBe('regular');
    expect(rankFor(999)).toBe('legend');
  });

  it('never celebrates the same level twice after points are taken back', () => {
    const high = run(full(10), {}, null, () => true);
    const seen = celebratedNow(high, badgesFor(high.stats, false));
    const low = run(full(2), {}, null, () => true);
    const after = celebratedNow(low, badgesFor(low.stats, false), seen);
    expect(after.level).toBe(seen.level);
    expect(pendingCelebrations(low, badgesFor(low.stats, false), after).some((c) => c.kind === 'level')).toBe(false);
  });
});
