/**
 * Years a task is worth, for every screen (and the path's task nodes):
 * `useWorths()` gives the worths, `worthForHabit` and `worthForQuest` pick
 * one, and `<Years>` shows it, blurred for free users.
 */
import type { StringKey } from '@/i18n';
import { t } from '@/i18n';
import type { Quest } from '@/retention/engine';
import type { HabitId } from '@/tracking/habits';
import type { Worth } from './worth';

export { Years } from './Years';
export type { YearsSize, YearsSource } from './Years';
export { useWorths } from './useWorths';
export { earnedSoFar, worthForHabit, worthForQuest } from './worth';
export type { Worth, WorthContext, Worths } from './worth';

/** What the Plus page offers for a habit, e.g. "See what your sleep is worth". */
export function habitHeadline(id: HabitId): string {
  return t(`years.headline.${id}` as StringKey);
}

/** The words after a habit's worth: reaching the target, or keeping it. */
export function worthLabel(worth: Worth | null): string | undefined {
  if (!worth) return undefined;
  return t(worth.kind === 'reach' ? 'years.ifKept' : 'years.keeping');
}

/** What the Plus page offers for a quest: its habit's worth, or the quest's. */
export function questHeadline(q: Pick<Quest, 'kind' | 'habit'>): string {
  if (q.kind === 'morningSleep') return habitHeadline('sleep');
  return q.habit ? habitHeadline(q.habit) : t('years.headline.quest');
}
