/**
 * The short counts in the top bar.
 */
import { describe, expect, it } from 'vitest';
import { compactCount } from '../src/retention/compact';

describe('compactCount', () => {
  it('keeps counts under a thousand as they are', () => {
    expect(compactCount(0)).toBe('0');
    expect(compactCount(7)).toBe('7');
    expect(compactCount(999)).toBe('999');
  });

  it('shows thousands with one decimal, rounded down', () => {
    expect(compactCount(1000)).toBe('1k');
    expect(compactCount(1240)).toBe('1.2k');
    expect(compactCount(1299)).toBe('1.2k');
    expect(compactCount(9999)).toBe('9.9k');
  });

  it('drops the decimal from ten thousand up', () => {
    expect(compactCount(10_000)).toBe('10k');
    expect(compactCount(12_480)).toBe('12k');
    expect(compactCount(999_999)).toBe('999k');
  });

  it('moves to millions', () => {
    expect(compactCount(1_000_000)).toBe('1M');
    expect(compactCount(2_450_000)).toBe('2.4M');
    expect(compactCount(25_000_000)).toBe('25M');
  });

  it('uses the decimal mark it is given', () => {
    expect(compactCount(1240, ',')).toBe('1,2k');
  });

  it('never shows a negative or a fraction', () => {
    expect(compactCount(-5)).toBe('0');
    expect(compactCount(12.9)).toBe('12');
  });
});
