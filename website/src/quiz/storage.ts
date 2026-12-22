/**
 * The quiz keeps its state in this browser only, so a reload or the trip to
 * checkout and back picks up where it was.
 */
import type { Answers } from './content';
import type { Units } from './inputs';
import type { FreeResult, PaidResult } from './types';

const KEY = 'nunio.quiz.v1';
const REPORT = 'nunio.report.v1';
const GATE = 'nunio.gate.v1';

export interface Saved {
  answers: Answers;
  index: number;
  result: FreeResult | null;
  units: Units;
  startedAt: number | null;
}

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Saved>;
      return { answers: s.answers ?? {}, index: s.index ?? 0, result: s.result ?? null, units: s.units ?? 'metric', startedAt: s.startedAt ?? null };
    }
  } catch {
    // Start fresh.
  }
  return { answers: {}, index: 0, result: null, units: 'metric', startedAt: null };
}

export function save(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private mode: the quiz still works, it just won't survive a reload.
  }
}

export function loadReport(): PaidResult | null {
  try {
    const raw = localStorage.getItem(REPORT);
    return raw ? (JSON.parse(raw) as PaidResult) : null;
  } catch {
    return null;
  }
}

export function saveReport(r: PaidResult): void {
  try {
    localStorage.setItem(REPORT, JSON.stringify(r));
  } catch {
    // Kept in memory for this visit.
  }
}

export const gateSeen = (): boolean => {
  try {
    return localStorage.getItem(GATE) === '1';
  } catch {
    return false;
  }
};

export function markGateSeen(): void {
  try {
    localStorage.setItem(GATE, '1');
  } catch {
    // Fine.
  }
}

export function clearAll(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(REPORT);
    localStorage.removeItem(GATE);
  } catch {
    // Nothing stored.
  }
}
