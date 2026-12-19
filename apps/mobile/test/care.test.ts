/**
 * Caring for Nunio: which habits are behind, how Nunio looks, and when a
 * rescue starts on opening the app.
 */
import { describe, expect, it } from 'vitest';
import { scaleChroma } from '../src/brand/color';
import { CARE, chromaDuring, CHROMA, lookFor, needsFor, parseOff, parseRescues, rescueDrops, rescueFor, withRescue } from '../src/care/engine';
import type { CareInput, Rescue } from '../src/care/engine';
import { addDays } from '../src/tracking/habits';
import type { CheckIn, HabitId } from '../src/tracking/habits';

const today = '2026-12-19';
const at = (day: string, hour = 9) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`);
const ci = (habit: HabitId, day: string, value = 1): CheckIn => ({ habit, day, value, at: at(day).toISOString() });

function input(over: Partial<CareInput> = {}): CareInput {
  return {
    habits: [
      { id: 'sleep', daily: true },
      { id: 'fruitVeg', daily: true },
      { id: 'activity', daily: true },
      { id: 'weight', daily: false },
    ],
    checkIns: [],
    meets: (c) => c.value >= 1,
    today,
    now: at(today, 9),
    start: addDays(today, -30),
    off: [],
    enabled: true,
    paused: false,
    rescues: [],
    ...over,
  };
}

/** Every daily habit met on each of the last n days before today. */
function metDays(n: number, habits: HabitId[] = ['sleep', 'fruitVeg', 'activity']): CheckIn[] {
  const out: CheckIn[] = [];
  for (let k = 1; k <= n; k++) for (const h of habits) out.push(ci(h, addDays(today, -k)));
  return out;
}

describe('needs', () => {
  it('counts missed days before today, up to the cap', () => {
    const needs = needsFor(input({ checkIns: [ci('sleep', addDays(today, -1)), ci('fruitVeg', addDays(today, -3))] }));
    expect(needs.find((n) => n.habit === 'sleep')?.lag).toBe(0);
    expect(needs.find((n) => n.habit === 'fruitVeg')?.lag).toBe(2);
    expect(needs.find((n) => n.habit === 'activity')?.lag).toBe(CARE.lagDays);
  });

  it('does not count days before tracking started', () => {
    const needs = needsFor(input({ start: addDays(today, -1) }));
    expect(needs.find((n) => n.habit === 'sleep')?.lag).toBe(1);
  });

  it('a check-in that misses the target still counts as missed', () => {
    const needs = needsFor(input({ checkIns: [ci('sleep', addDays(today, -1), 0), ci('sleep', today, 0)] }));
    const sleep = needs.find((n) => n.habit === 'sleep');
    expect(sleep?.lag).toBe(CARE.lagDays);
    expect(sleep?.done).toBe(false);
  });

  it('weight is due a week after the last weigh-in', () => {
    const recent = needsFor(input({ checkIns: [ci('weight', addDays(today, -3), 70)] }));
    expect(recent.find((n) => n.habit === 'weight')).toMatchObject({ done: true, lag: 0 });
    const old = needsFor(input({ checkIns: [ci('weight', addDays(today, -8), 70)] }));
    expect(old.find((n) => n.habit === 'weight')).toMatchObject({ done: false, lag: 1 });
  });
});

describe('look', () => {
  it('is normal when nothing is behind', () => {
    expect(lookFor(input({ checkIns: [...metDays(3), ci('weight', today, 70)] }))).toBe('normal');
  });

  it('fades with one or two habits behind and goes grey with three', () => {
    expect(lookFor(input({ checkIns: metDays(3, ['sleep', 'fruitVeg']) }))).toBe('fading');
    expect(lookFor(input({ checkIns: [] }))).toBe('grey');
  });

  it('is vivid once every daily habit is done today, or right after a rescue', () => {
    expect(lookFor(input({ checkIns: [ci('sleep', today), ci('fruitVeg', today), ci('activity', today)] }))).toBe('vivid');
    const rescues: Rescue[] = [{ at: at(today, 8).toISOString(), day: today, needs: ['sleep'] }];
    expect(lookFor(input({ rescues }))).toBe('vivid');
    expect(lookFor(input({ rescues, now: at(today, 13) }))).toBe('grey');
  });

  it('holds still in a pause', () => {
    expect(lookFor(input({ paused: true }))).toBe('frozen');
  });
});

describe('rescue', () => {
  it('covers each habit behind, most behind first, three at most', () => {
    const checkIns = [ci('sleep', addDays(today, -1)), ci('fruitVeg', addDays(today, -2)), ci('weight', addDays(today, -2), 70)];
    expect(rescueFor(input({ checkIns }))).toEqual(['activity', 'fruitVeg']);
    expect(rescueFor(input())).toHaveLength(CARE.maxTasks);
  });

  it('still asks for one task when nothing is behind but something is left today', () => {
    expect(rescueFor(input({ checkIns: [...metDays(3), ci('weight', today, 70)] }))).toEqual(['sleep']);
  });

  it('skips habits done today and habits switched off', () => {
    const r = rescueFor(input({ checkIns: [ci('sleep', today)], off: ['activity'] }));
    expect(r).toEqual(['fruitVeg', 'weight']);
  });

  it('never runs on the first day, in a pause, when off, or with everything done', () => {
    expect(rescueFor(input({ start: today }))).toBeNull();
    expect(rescueFor(input({ paused: true }))).toBeNull();
    expect(rescueFor(input({ enabled: false }))).toBeNull();
    const all = [ci('sleep', today), ci('fruitVeg', today), ci('activity', today), ci('weight', today, 70)];
    expect(rescueFor(input({ checkIns: all }))).toBeNull();
  });

  it('waits four hours between rescues, then asks for one habit not helped yet', () => {
    const first: Rescue = { at: at(today, 8).toISOString(), day: today, needs: ['sleep', 'fruitVeg', 'activity'] };
    expect(rescueFor(input({ rescues: [first], now: at(today, 11) }))).toBeNull();
    expect(rescueFor(input({ rescues: [first], now: at(today, 13) }))).toEqual(['weight']);
  });

  it('stops after three a day', () => {
    const rescues: Rescue[] = [6, 11, 16].map((h) => ({ at: at(today, h).toISOString(), day: today, needs: ['sleep'] }));
    expect(rescueFor(input({ rescues, now: at(today, 22) }))).toBeNull();
  });
});

describe('rewards and colour', () => {
  it('pays two Drops a task and a bonus for the whole rescue', () => {
    expect(rescueDrops(3)).toBe(8);
    expect(rescueDrops(1)).toBe(4);
    expect(rescueDrops(0)).toBe(0);
  });

  it('brings the colour back a share per task', () => {
    expect(chromaDuring('grey', 0, 3)).toBeCloseTo(CHROMA.grey);
    expect(chromaDuring('grey', 3, 3)).toBeCloseTo(CHROMA.vivid);
    const mid = chromaDuring('grey', 1, 3);
    expect(mid).toBeGreaterThan(CHROMA.grey);
    expect(mid).toBeLessThan(CHROMA.vivid);
  });

  it('scales chroma but keeps lightness', () => {
    expect(scaleChroma('#f5b230', 1)).toBe('#f5b230');
    const grey = scaleChroma('#f5b230', 0);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(grey.slice(i, i + 2), 16));
    expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThan(16);
    expect(scaleChroma('#16182e', 0.5)).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('keeps two weeks of rescues and parses only good entries', () => {
    const old: Rescue = { at: at(addDays(today, -20)).toISOString(), day: addDays(today, -20), needs: ['sleep'] };
    const now: Rescue = { at: at(today).toISOString(), day: today, needs: ['sleep'] };
    expect(withRescue([old], now)).toEqual([now]);
    expect(parseRescues(JSON.stringify([now, { day: 1 }]))).toEqual([now]);
    expect(parseRescues('nope')).toEqual([]);
    expect(parseOff(JSON.stringify(['sleep', 'nope']))).toEqual(['sleep']);
  });
});
