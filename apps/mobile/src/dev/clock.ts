/**
 * The app's clock. In a release build it is the device clock. The dev menu
 * can move it forward by whole days, to test the path, streaks and unlocks
 * without waiting.
 */
const DAY_MS = 864e5;
let offsetDays = 0;
const listeners = new Set<() => void>();

export function now(): Date {
  return new Date(Date.now() + offsetDays * DAY_MS);
}

export const devOffsetDays = (): number => offsetDays;

export function setDevOffsetDays(days: number): void {
  offsetDays = Math.max(0, Math.round(days));
  for (const f of listeners) f();
}

/** Called whenever the dev menu moves the clock. */
export function onClockChange(f: () => void): () => void {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
