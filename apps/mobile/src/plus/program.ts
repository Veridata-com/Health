/**
 * The plan as a 12-week program, built on the rank ladders. Three phases of
 * four weeks: the marker worth the most years climbs first, then it holds
 * while the next one climbs, and in the last phase a third one starts.
 *
 * The order is fixed when the program starts, so the focus does not jump
 * around as the numbers move. Each week adapts: hit the target on enough
 * days and the goal stays at five days; fall short and next week asks for
 * one day more than you managed, never fewer than three.
 *
 * Pure, so the tests can import it.
 */
import type { Percentiles } from '@vitalic/engine';
import type { Answers } from '../quiz/definition';
import type { MarkerId } from '../ranks/engine';
import { MARKER_DEFS, stepOf } from '../ranks/engine';
import { addDays, daysBetween } from '../tracking/habits';
import type { CheckIn } from '../tracking/habits';

export const PROGRAM_WEEKS = 12;
export const PHASE_WEEKS = 4;
/** Days on target that count as a good week, and the least a week asks for. */
export const GOOD_WEEK = 5;
export const MIN_WEEK = 3;
/** Weeks free users get in full; the rest of the program is Plus. */
export const FREE_WEEKS = 1;

export interface Program {
  /** The day week 1 started. */
  start: string;
  /** Markers in the order they climb. */
  order: MarkerId[];
}

/** The order to climb in: most years at the next rank first, then the rest as listed. */
export function focusOrder(markers: MarkerId[], gains: Partial<Record<MarkerId, Percentiles>>): MarkerId[] {
  const worth = (m: MarkerId) => gains[m]?.p50 ?? 0;
  return [...markers].map((m, i) => ({ m, i })).sort((a, b) => worth(b.m) - worth(a.m) || a.i - b.i).map((x) => x.m);
}

/** The program week of a day, from 0, or PROGRAM_WEEKS once it is over. */
export function programWeek(start: string, today: string): number {
  const d = daysBetween(start, today);
  return Math.max(0, Math.min(PROGRAM_WEEKS, Math.floor(d / 7)));
}

export interface PlanWeek {
  week: number;
  phase: number;
  /** The marker climbing this week. */
  climbing: MarkerId | null;
  /** Markers climbed earlier, now held. */
  holding: MarkerId[];
}

export function planWeek(order: MarkerId[], week: number): PlanWeek {
  const phase = Math.min(2, Math.floor(Math.min(week, PROGRAM_WEEKS - 1) / PHASE_WEEKS));
  return { week, phase, climbing: order[phase] ?? null, holding: order.slice(0, Math.min(phase, order.length)) };
}

/** What each phase climbs, for the overview. */
export function phases(order: MarkerId[]): (MarkerId | null)[] {
  return [0, 1, 2].map((p) => order[p] ?? null);
}

/** Days in a week (7 days from `from`) a daily marker reached a step; null for weekly markers. */
export function daysOnStep(marker: MarkerId, step: number, checkIns: CheckIn[], from: string, a: Answers): number | null {
  const habit = MARKER_DEFS[marker].habit;
  if (MARKER_DEFS[marker].cadence !== 'daily' || !habit) return null;
  const to = addDays(from, 6);
  return checkIns.filter((c) => c.habit === habit && c.day >= from && c.day <= to && stepOf(marker, c.value, a) >= step).length;
}

/** Days the week asks for, given last week's days on target (null when there was no last week). */
export function weekGoal(lastWeek: number | null): number {
  if (lastWeek === null || lastWeek >= GOOD_WEEK) return GOOD_WEEK;
  return Math.max(MIN_WEEK, lastWeek + 1);
}

export function parseProgram(raw: string | null): Program | null {
  try {
    const v = raw ? (JSON.parse(raw) as Program) : null;
    return v && typeof v.start === 'string' && Array.isArray(v.order) ? v : null;
  } catch {
    return null;
  }
}
