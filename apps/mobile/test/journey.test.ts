/**
 * The first-week path: the journey day, what opens when, and the path of
 * nodes built from the check-ins and pages opened.
 */
import { describe, expect, it } from 'vitest';
import { addDays } from '../src/tracking/habits';
import {
  buildPath,
  checkInsToGo,
  exploreOpenOn,
  isUnlocked,
  journeyDay,
  journeyDays,
  LAST_UNLOCK_DAY,
  newlyUnlocked,
  PLUS_FEATURES,
  UNLOCKS,
  unitOf,
  unlockDay,
} from '../src/journey/engine';
import type { FeatureId, PathInput } from '../src/journey/engine';

const TODAY = '2026-12-16';
const ago = (n: number) => addDays(TODAY, -n);
/** One check-in on each of these days ago. */
const on = (...n: number[]) => n.map((d) => ({ day: ago(d) }));

describe('journey day', () => {
  it('is 1 on the day of the first result', () => {
    expect(journeyDay({ checkIns: [], start: TODAY, today: TODAY })).toBe(1);
  });

  it('counts distinct days with a check-in, today included', () => {
    expect(journeyDay({ checkIns: [...on(2, 1, 0), ...on(1)], start: ago(2), today: TODAY })).toBe(4);
  });

  it('waits on missed days instead of skipping them', () => {
    // Ten calendar days since the start, two of them with a check-in.
    expect(journeyDay({ checkIns: on(10, 3), start: ago(10), today: TODAY })).toBe(3);
  });

  it('does not count paused days, and a pause does not block', () => {
    const pauses = [{ from: ago(4), to: ago(2) }];
    expect(journeyDay({ checkIns: on(5, 3, 1), start: ago(5), today: TODAY, pauses })).toBe(3);
  });

  it('ignores check-ins before the start and after today', () => {
    expect(journeyDay({ checkIns: [...on(9, 1), { day: addDays(TODAY, 2) }], start: ago(5), today: TODAY })).toBe(2);
    expect(journeyDays({ checkIns: on(3, 3, 1), start: null, today: TODAY })).toEqual([ago(3), ago(1)]);
  });

  it('opens everything for a restored backup with a long history', () => {
    const checkIns = Array.from({ length: 200 }, (_, i) => ({ day: ago(i) }));
    const day = journeyDay({ checkIns, start: ago(400), today: TODAY });
    expect(day).toBe(201);
    for (const f of Object.keys(UNLOCKS) as FeatureId[]) expect(isUnlocked(f, day)).toBe(true);
  });
});

describe('unlocks', () => {
  it('follows the schedule', () => {
    expect(isUnlocked('result', 1)).toBe(true);
    expect(isUnlocked('causes', 1)).toBe(false);
    expect(isUnlocked('causes', 2)).toBe(true);
    expect(unlockDay('league')).toBe(4);
    expect(isUnlocked('league', 3)).toBe(false);
  });

  it('caps at day 7', () => {
    expect(Math.max(...Object.values(UNLOCKS))).toBe(LAST_UNLOCK_DAY);
    for (const f of Object.keys(UNLOCKS) as FeatureId[]) expect(isUnlocked(f, 7)).toBe(true);
  });

  it('counts the check-ins to go', () => {
    expect(checkInsToGo('league', 2)).toBe(2);
    expect(checkInsToGo('league', 4)).toBe(0);
    expect(checkInsToGo('league', 30)).toBe(0);
  });

  it('lists what newly opened between two days', () => {
    expect(newlyUnlocked(1, 1)).toEqual([]);
    expect(newlyUnlocked(1, 2)).toEqual(['causes']);
    expect(newlyUnlocked(2, 4)).toEqual(['trends', 'whatIf', 'league']);
    expect(newlyUnlocked(6, 12)).toEqual(['recap', 'rescore']);
    expect(newlyUnlocked(7, 40)).toEqual([]);
  });

  it('opens what Plus pays for on day 1 for a Plus member (guideline 3.1.2(a))', () => {
    for (const f of PLUS_FEATURES) {
      expect(isUnlocked(f, 1)).toBe(false);
      expect(isUnlocked(f, 1, true)).toBe(true);
      expect(checkInsToGo(f, 1, true)).toBe(0);
    }
    // The free parts keep their pace.
    expect(isUnlocked('league', 1, true)).toBe(false);
    expect(checkInsToGo('league', 2, true)).toBe(2);
    // Paid parts that were open already are not announced again.
    expect(newlyUnlocked(2, 4, true)).toEqual(['league']);
    expect(newlyUnlocked(6, 12, true)).toEqual([]);
  });

  it('names only features the Plus table sells', () => {
    expect(PLUS_FEATURES).toEqual(['trends', 'whatIf', 'breakdown', 'recap', 'rescore']);
  });
});

describe('explore quests', () => {
  it('only point at pages open at the start of the day', () => {
    expect(exploreOpenOn([], TODAY)).toEqual(['lever', 'sources']);
    // A check-in today opens causes for the path, but today's quests stay as they were.
    expect(exploreOpenOn([TODAY], TODAY)).toEqual(['lever', 'sources']);
    expect(exploreOpenOn([ago(1)], TODAY)).toEqual(['lever', 'sources', 'causes']);
    expect(exploreOpenOn(on(6, 5, 4, 3, 2, 1).map((c) => c.day), TODAY)).toHaveLength(7);
  });
});

function input(days: string[], extra: Partial<PathInput> = {}): PathInput {
  return { days, today: TODAY, todayShare: days.includes(TODAY) ? 1 : 0, activity: {}, points: {}, chests: [], daily: ['sleep', 'activity'], ...extra };
}

describe('path', () => {
  it('has the seven days of the first week, two tasks each, with chests and a checkpoint', () => {
    const p = buildPath(input([]));
    const days = p.sections.filter((s) => s.kind === 'day');
    expect(days.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const s of days) expect(s.nodes.filter((n) => n.type === 'task')).toHaveLength(2);
    expect(days.filter((s) => s.nodes.some((n) => n.type === 'chest')).map((s) => s.index)).toEqual([2, 4, 6]);
    expect(days[6]?.nodes.at(-1)?.type).toBe('checkpoint');
    // A preview of the first unit follows, locked.
    expect(p.sections.at(-1)).toMatchObject({ kind: 'unit', index: 1, locked: true });
  });

  it('starts a new user on logging one habit, with later days locked', () => {
    const p = buildPath(input([]));
    expect(p.day).toBe(1);
    expect(p.current).toMatchObject({ day: 1, task: 'logOne', state: 'current' });
    expect(p.sections[1]?.locked).toBe(true);
    expect(p.sections[1]?.nodes.every((n) => n.state === 'locked')).toBe(true);
  });

  it('moves on to the next task that can be done today', () => {
    const p = buildPath(input([TODAY]));
    expect(p.day).toBe(2);
    expect(p.current).toMatchObject({ day: 1, task: 'topChange' });
    const next = buildPath(input([TODAY], { activity: { [TODAY]: ['lever'] } }));
    // Day 2's check-in waits for tomorrow, so reading the top cause comes first.
    expect(next.current).toMatchObject({ day: 2, task: 'topCause' });
    const checkIn = next.sections[1]?.nodes[0];
    expect(checkIn).toMatchObject({ task: 'checkIn', state: 'open', waiting: true });
  });

  it('points at the waiting check-in when nothing else is left today', () => {
    const p = buildPath(input([TODAY], { activity: { [TODAY]: ['lever', 'causes'] } }));
    expect(p.current).toMatchObject({ day: 2, task: 'checkIn', waiting: true });
  });

  it('shows a partly done check-in with its progress', () => {
    const p = buildPath(input([ago(1), TODAY], { todayShare: 0.5, activity: { [ago(1)]: ['lever'] } }));
    expect(p.current).toMatchObject({ day: 2, task: 'checkIn', progress: 0.5 });
  });

  it('opens a chest once the days before it are done', () => {
    const days = [ago(2), ago(1), TODAY];
    const p = buildPath(input(days, { activity: { [ago(2)]: ['lever', 'causes'] } }));
    const chest = p.sections[1]?.nodes.find((n) => n.type === 'chest');
    expect(chest?.state).toBe('done');
    const missing = buildPath(input(days, { activity: { [ago(2)]: ['lever'] } }));
    expect(missing.sections[1]?.nodes.find((n) => n.type === 'chest')?.state).toBe('open');
  });

  it('counts points and chests only from the day they open', () => {
    const days = [ago(4), ago(3), ago(2), ago(1)];
    const early = buildPath(input(days, { points: { [ago(4)]: 80 }, chests: [ago(4)] }));
    const day4 = early.sections[3]?.nodes.find((n) => n.task === 'points');
    expect(day4?.state).not.toBe('done');
    const later = buildPath(input(days, { points: { [ago(2)]: 30, [ago(1)]: 60 } }));
    expect(later.sections[3]?.nodes.find((n) => n.task === 'points')?.state).toBe('done');
  });

  it('continues in units of seven days after the first week', () => {
    const days = Array.from({ length: 9 }, (_, i) => ago(8 - i));
    const p = buildPath(input(days));
    expect(p.day).toBe(10);
    expect(unitOf(10)).toBe(1);
    expect(p.sections.map((s) => [s.kind, s.index, s.locked])).toEqual([
      ['unit', 1, false],
      ['unit', 2, true],
    ]);
    const u1 = p.sections[0]!;
    expect(u1.theme).toBe('sleep');
    expect(p.sections[1]?.theme).toBe('activity');
    expect(u1.nodes.map((n) => n.type)).toEqual(['task', 'task', 'task', 'chest', 'task', 'task', 'task', 'chest', 'task', 'checkpoint']);
    // Days 8 and 9 are done, today is day 10 and already logged, so day 10's check-in waits.
    expect(u1.nodes.filter((n) => n.state === 'done').map((n) => n.day)).toEqual([8, 9]);
    expect(p.current).toMatchObject({ day: 10, waiting: true });
  });

  it('places a unit chest after every third node and moves to the next unit', () => {
    const days = Array.from({ length: 14 }, (_, i) => ago(14 - i));
    const p = buildPath(input(days));
    expect(p.day).toBe(15);
    expect(p.sections.map((s) => s.index)).toEqual([2, 3]);
    const u1 = buildPath(input(days.slice(0, 13))).sections[0]!;
    expect(u1.nodes.filter((n) => n.type === 'chest').every((n) => n.state === 'done')).toBe(true);
    expect(u1.nodes.at(-1)).toMatchObject({ type: 'checkpoint', state: 'open' });
  });
});
