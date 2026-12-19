/** The quiz bar runs ahead early and eases late; the time left stays honest. */
import { describe, expect, it } from 'vitest';
import { paceFill, timeLeft } from '../src/quiz/pace';

describe('pace', () => {
  it('starts at 0, ends at 1 and always runs ahead of the true share', () => {
    expect(paceFill(0)).toBe(0);
    expect(paceFill(1)).toBe(1);
    for (const x of [0.1, 0.3, 0.5, 0.8, 0.95]) expect(paceFill(x)).toBeGreaterThan(x);
  });
  it('moves more per question at the start than at the end', () => {
    expect(paceFill(0.1) - paceFill(0)).toBeGreaterThan(paceFill(1) - paceFill(0.9));
  });
  it('counts the questions left for the time', () => {
    expect(timeLeft(1)).toEqual({ kind: 'last' });
    expect(timeLeft(4)).toEqual({ kind: 'underMinute' });
    expect(timeLeft(15)).toEqual({ kind: 'minutes', minutes: 3 });
  });
});
