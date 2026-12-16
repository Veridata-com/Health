/**
 * The web version keeps nothing and has no reminders; they run in the phone app.
 */
import type { ReminderSettings } from './settings';

export const remindersSupported = false;

export async function applyReminders(_s: ReminderSettings): Promise<'ok' | 'denied' | 'unsupported'> {
  return 'unsupported';
}

export async function refreshReminders(): Promise<void> {}

export function setStreakContext(_next: { today: string; doneToday: boolean; streak: number; pauseEnd: string | null }): void {}
