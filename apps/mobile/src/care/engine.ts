/**
 * Caring for Nunio. Nunio's needs mirror the person's habits: a habit that is
 * behind makes Nunio fade toward grey, and opening the app then starts a
 * rescue of one to three quick care tasks. Afterwards Nunio hands the same
 * habits back as the person's own tasks for today.
 *
 * Everything here is worked out from the check-ins and a short log of
 * rescues, so it needs no state of its own beyond that log.
 */
import { addDays, daysBetween, HABITS } from '../tracking/habits';
import type { CheckIn, HabitId } from '../tracking/habits';

export const CARE = {
  /** Rescues a day at most. */
  maxRescues: 3,
  /** Hours between two rescues, and how long Nunio stays vivid after one. */
  gapHours: 4,
  /** Tasks in one rescue at most. */
  maxTasks: 3,
  /** Drops per care task, and the bonus for finishing a whole rescue. */
  taskDrops: 2,
  bonusDrops: 2,
  /** Days back that count toward how far behind a daily habit is. */
  lagDays: 3,
  /** Days before an occasional habit (weight, fitness) is due again. */
  due: { weight: 7, fitness: 30 } as Partial<Record<HabitId, number>>,
} as const;

export type Look = 'vivid' | 'normal' | 'fading' | 'grey' | 'frozen';

/** How much of Nunio's colour shows for each look: 0 grey, 1 his normal colours. */
export const CHROMA: Record<Look, number> = { vivid: 1.15, normal: 1, fading: 0.5, grey: 0.15, frozen: 1 };

export interface Rescue {
  /** ISO time the rescue was finished. */
  at: string;
  day: string;
  needs: HabitId[];
}

export interface Need {
  habit: HabitId;
  /** Logged today and on target (occasional habits: logged recently enough). */
  done: boolean;
  /** Days in a row it was missed before today, up to `CARE.lagDays`. */
  lag: number;
}

export interface CareInput {
  habits: { id: HabitId; daily: boolean }[];
  checkIns: CheckIn[];
  meets: (c: CheckIn) => boolean;
  today: string;
  now: Date;
  /** The day tracking started; days before it never count as missed. */
  start: string | null;
  /** Habits the person left out of rescues in Settings. */
  off: HabitId[];
  /** Whether rescues are on at all. */
  enabled: boolean;
  paused: boolean;
  rescues: Rescue[];
}

const ORDER = HABITS.map((h) => h.id);

/** Each tracked habit as one of Nunio's needs. */
export function needsFor(input: Pick<CareInput, 'habits' | 'checkIns' | 'meets' | 'today' | 'start'>): Need[] {
  const { habits, checkIns, meets, today, start } = input;
  return habits.map((h) => {
    const mine = checkIns.filter((c) => c.habit === h.id && c.day <= today);
    if (!h.daily) {
      const every = CARE.due[h.id] ?? 14;
      const last = mine.reduce<string | null>((m, c) => (m === null || c.day > m ? c.day : m), null);
      const since = last ?? start;
      const lag = since === null ? 0 : daysBetween(since, today) >= every ? 1 : 0;
      return { habit: h.id, done: lag === 0, lag };
    }
    const met = new Set(mine.filter(meets).map((c) => c.day));
    let lag = 0;
    for (let k = 1; k <= CARE.lagDays; k++) {
      const day = addDays(today, -k);
      if (start === null || day < start || met.has(day)) break;
      lag++;
    }
    return { habit: h.id, done: met.has(today), lag };
  });
}

function hoursSince(at: string, now: Date): number {
  return (now.getTime() - new Date(at).getTime()) / 3_600_000;
}

/** The last rescue, if it finished within the gap. */
function recentRescue(rescues: Rescue[], now: Date): Rescue | null {
  const last = rescues[rescues.length - 1];
  return last && hoursSince(last.at, now) < CARE.gapHours && hoursSince(last.at, now) >= 0 ? last : null;
}

/** How Nunio looks right now. */
export function lookFor(input: CareInput, needs = needsFor(input)): Look {
  if (input.paused) return 'frozen';
  const daily = needs.filter((n) => input.habits.find((h) => h.id === n.habit)?.daily);
  if (daily.length > 0 && daily.every((n) => n.done)) return 'vivid';
  if (recentRescue(input.rescues, input.now)) return 'vivid';
  const behind = needs.filter((n) => !n.done && n.lag > 0).length;
  if (behind === 0) return 'normal';
  return behind >= 3 ? 'grey' : 'fading';
}

/**
 * The habits a rescue should cover on this open, most behind first, or null
 * when Nunio does not need help now. The first rescue of a day covers one
 * task per habit that is behind (one at least, three at most); a later one,
 * after the gap, covers one habit still to do.
 */
export function rescueFor(input: CareInput, needs = needsFor(input)): HabitId[] | null {
  const { enabled, paused, today, start, rescues, now, off } = input;
  if (!enabled || paused || start === null || today <= start) return null;
  const todays = rescues.filter((r) => r.day === today);
  if (todays.length >= CARE.maxRescues || recentRescue(rescues, now)) return null;
  const helped = new Map<HabitId, number>();
  for (const r of todays) for (const h of r.needs) helped.set(h, (helped.get(h) ?? 0) + 1);
  const open = needs
    .filter((n) => !n.done && !off.includes(n.habit))
    .sort((a, b) => (helped.get(a.habit) ?? 0) - (helped.get(b.habit) ?? 0) || b.lag - a.lag || ORDER.indexOf(a.habit) - ORDER.indexOf(b.habit));
  if (open.length === 0) return null;
  if (todays.length > 0) return [open[0]!.habit];
  const behind = open.filter((n) => n.lag > 0).length;
  const count = Math.min(CARE.maxTasks, Math.max(1, behind), open.length);
  return open.slice(0, count).map((n) => n.habit);
}

/**
 * The habits to help with when the person asks for a rescue themselves, from
 * Home: like the first rescue of a day, without the timing rules.
 */
export function helpFor(input: CareInput, needs = needsFor(input)): HabitId[] | null {
  if (input.paused) return null;
  const open = needs
    .filter((n) => !n.done && !input.off.includes(n.habit))
    .sort((a, b) => b.lag - a.lag || ORDER.indexOf(a.habit) - ORDER.indexOf(b.habit));
  if (open.length === 0) return null;
  const behind = open.filter((n) => n.lag > 0).length;
  return open.slice(0, Math.min(CARE.maxTasks, Math.max(1, behind))).map((n) => n.habit);
}

/** Drops a finished rescue pays. */
export function rescueDrops(tasks: number): number {
  return tasks * CARE.taskDrops + (tasks > 0 ? CARE.bonusDrops : 0);
}

/** Colour Nunio shows after `done` of `total` tasks, starting from a look. */
export function chromaDuring(from: Look, done: number, total: number): number {
  if (total <= 0) return CHROMA[from];
  const start = CHROMA[from];
  return start + ((CHROMA.vivid - start) * Math.min(done, total)) / total;
}

/** Keeps the last two weeks of rescues. */
export function withRescue(rescues: Rescue[], r: Rescue): Rescue[] {
  const from = addDays(r.day, -13);
  return [...rescues.filter((x) => x.day >= from), r];
}

export function parseRescues(raw: string | null): Rescue[] {
  try {
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v.filter((r) => r && typeof r.at === 'string' && typeof r.day === 'string' && Array.isArray(r.needs)) as Rescue[]) : [];
  } catch {
    return [];
  }
}

export function parseOff(raw: string | null): HabitId[] {
  try {
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v.filter((h) => ORDER.includes(h as HabitId)) as HabitId[]) : [];
  } catch {
    return [];
  }
}
