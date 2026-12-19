/**
 * How the quiz bar fills and the time left it shows. The bar runs ahead at
 * the start and eases toward the end, so the first answers feel like big
 * steps. The time left is honest: it counts the questions still to come.
 */

/** Bigger is more front-loaded; 1 would be a straight line. */
export const PACE_POWER = 1.7;
/** Seconds a question takes on average, for the time left. */
export const SECONDS_PER_QUESTION = 10;

/** The bar's fill for the share of questions answered, from 0 to 1. */
export function paceFill(done: number): number {
  const x = Math.max(0, Math.min(1, done));
  return 1 - (1 - x) ** PACE_POWER;
}

export type TimeLeft = { kind: 'last' } | { kind: 'underMinute' } | { kind: 'minutes'; minutes: number };

/** The time left for the questions still to answer, this one included. */
export function timeLeft(remaining: number): TimeLeft {
  if (remaining <= 1) return { kind: 'last' };
  const seconds = remaining * SECONDS_PER_QUESTION;
  if (seconds < 60) return { kind: 'underMinute' };
  return { kind: 'minutes', minutes: Math.ceil(seconds / 60) };
}
