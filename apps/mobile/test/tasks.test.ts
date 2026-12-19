import { describe, expect, it } from 'vitest';
import { FREE_PHOTOS, proofPhotos, taskComplete, taskHave, taskProof } from '../src/ranks/tasks';
import { dropsOnDay } from '../src/retention/drops';

describe('rank task proof', () => {
  it('needs a photo for tasks that leave something to show', () => {
    expect(taskProof('sleep.2.2')).toEqual({ kind: 'photo' });
    expect(taskProof('diet.1.1')).toEqual({ kind: 'photo' });
  });

  it('counts yes-days in the check-in for the caffeine task', () => {
    expect(taskProof('sleep.2.1')).toEqual({ kind: 'checkin', days: 3 });
    const days = { 'sleep.2.1': ['2026-12-15', '2026-12-16', '2026-12-16'] };
    expect(taskHave('sleep.2.1', days)).toBe(2);
    expect(taskComplete('sleep.2.1', days)).toBe(false);
    expect(taskComplete('sleep.2.1', { 'sleep.2.1': ['2026-12-15', '2026-12-16', '2026-12-17'] })).toBe(true);
  });

  it('never completes a photo task from check-ins', () => {
    expect(taskComplete('sleep.2.2', { 'sleep.2.2': ['2026-12-17'] })).toBe(false);
  });

  it('lists photos newest first', () => {
    const list = proofPhotos([
      { id: 'a', day: '2026-12-10', photo: 'x', at: '2026-12-10T08:00:00Z' },
      { id: 'b', day: '2026-12-12', photo: 'y', at: '2026-12-12T08:00:00Z' },
      { id: 'c', day: '2026-12-13' },
    ]);
    expect(list.map((p) => p.id)).toEqual(['b', 'a']);
    expect(FREE_PHOTOS).toBe(6);
  });

  it('adds finished tasks to the Drops of the day', () => {
    expect(dropsOnDay({ days: [] }, '2026-12-17', 2)).toBe(20);
  });
});
