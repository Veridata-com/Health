/**
 * When the Plus page opens by itself. The rules are kept here, pure and
 * tested; `useTriggers` applies them where celebrations close and when the
 * app opens.
 *
 * - day7: right after the 7-day streak celebration closes (the strongest).
 * - league: right after a league promotion celebration closes.
 * - day3: on opening the app once trends are open and there is a trend.
 * - fiveDays: on opening the app after 5 logged days, with habits that
 *   have a worth.
 * Each fires once, at most one opens a day, never for Plus members, never
 * before the full free result was seen, and never from a day lock (a
 * locked part of the path is the path's own message, not a sale).
 */
export type TriggerId = 'day3' | 'day7' | 'league' | 'fiveDays';

export type TriggerEvent = { kind: 'open' } | { kind: 'celebrationClosed'; celebration: 'streak7' | 'league' } | { kind: 'lock' };

/** What was shown, kept in the `plusMoments` setting. */
export interface PlusMoments {
  /** The day the full free result was first seen. */
  resultSeen?: string;
  /** The day each trigger fired. */
  shown: Partial<Record<TriggerId, string>>;
  /** The day the soft card at the end of the result was closed. */
  cardClosed?: string;
}

export const NO_MOMENTS: PlusMoments = { shown: {} };

export interface TriggerContext {
  isPlus: boolean;
  today: string;
  moments: PlusMoments;
  /** Days with a check-in. */
  loggedDays: number;
  /** The trends page is open and has at least two points. */
  trendReady: boolean;
  /** Habits with a worth from the model. */
  worthCount: number;
}

/** Days logged before the fiveDays trigger. */
export const FIVE_DAYS = 5;

/** Whether an automatic Plus page already opened on a day. */
export function shownOn(moments: PlusMoments, day: string): boolean {
  return Object.values(moments.shown).includes(day);
}

/** The trigger an event fires, or null. */
export function pickTrigger(event: TriggerEvent, ctx: TriggerContext): TriggerId | null {
  const { isPlus, today, moments } = ctx;
  if (isPlus || !moments.resultSeen || shownOn(moments, today)) return null;
  const fresh = (id: TriggerId) => moments.shown[id] === undefined;
  switch (event.kind) {
    case 'lock':
      return null;
    case 'celebrationClosed': {
      const id: TriggerId = event.celebration === 'streak7' ? 'day7' : 'league';
      return fresh(id) ? id : null;
    }
    case 'open':
      if (fresh('day3') && ctx.trendReady) return 'day3';
      if (fresh('fiveDays') && ctx.loggedDays >= FIVE_DAYS && ctx.worthCount > 0) return 'fiveDays';
      return null;
  }
}

/** The record after a trigger fired today. */
export function withShown(moments: PlusMoments, id: TriggerId, today: string): PlusMoments {
  return { ...moments, shown: { ...moments.shown, [id]: today } };
}

/** The record once the full free result was seen; the first day stays. */
export function withResultSeen(moments: PlusMoments, today: string): PlusMoments {
  return moments.resultSeen ? moments : { ...moments, resultSeen: today };
}

/** The soft card at the end of the result: free users, until closed. */
export function showResultCard(isPlus: boolean, moments: PlusMoments): boolean {
  return !isPlus && !moments.cardClosed;
}

export function parseMoments(raw: string | null): PlusMoments {
  try {
    const v = raw ? (JSON.parse(raw) as PlusMoments) : null;
    return v && typeof v === 'object' && v.shown && typeof v.shown === 'object' ? v : NO_MOMENTS;
  } catch {
    return NO_MOMENTS;
  }
}
