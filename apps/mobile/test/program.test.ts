import { describe, expect, it } from 'vitest';
import { focusOrder, planWeek, programWeek, weekGoal } from '../src/plus/program';
import { dropsBalance, welcomeGift, WELCOME_GIFT } from '../src/retention/drops';

const g = (p50: number) => ({ p10: p50, p50, p90: p50 });

describe('12-week plan', () => {
  it('climbs the marker worth the most years first', () => {
    expect(focusOrder(['sleep', 'diet', 'movement'], { diet: g(0.2), movement: g(1.1) })).toEqual(['movement', 'diet', 'sleep']);
  });

  it('counts weeks from the start and stops at 12', () => {
    expect(programWeek('2026-12-01', '2026-12-07')).toBe(0);
    expect(programWeek('2026-12-01', '2026-12-08')).toBe(1);
    expect(programWeek('2026-12-01', '2027-06-01')).toBe(12);
  });

  it('holds earlier markers while the next one climbs', () => {
    expect(planWeek(['movement', 'diet', 'sleep'], 5)).toEqual({ week: 5, phase: 1, climbing: 'diet', holding: ['movement'] });
    expect(planWeek(['movement'], 9).climbing).toBeNull();
  });

  it('asks for one day more than a short week, never fewer than three', () => {
    expect(weekGoal(null)).toBe(5);
    expect(weekGoal(6)).toBe(5);
    expect(weekGoal(3)).toBe(4);
    expect(weekGoal(0)).toBe(3);
  });

  it('adds the welcome Drops to the balance', () => {
    expect(dropsBalance(20, welcomeGift('2026-12-17'))).toBe(20 + WELCOME_GIFT.drops);
  });
});
