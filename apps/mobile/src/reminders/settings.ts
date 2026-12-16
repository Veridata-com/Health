/**
 * Reminder settings, shared by the phone and web versions. Reminders are
 * local notifications only: no push server, and they work offline.
 */
import { store } from '@/storage/db';

export interface DailyTime {
  on: boolean;
  hour: number;
  minute: number;
}

export interface ReminderSettings {
  /** Log today's check-ins. */
  checkIn: DailyTime;
  /** Wind down before bed; the time here is the target bedtime. */
  windDown: DailyTime;
  /** Time to move. */
  move: DailyTime;
  /** In the evening, only on days the check-in is still open. */
  streak: DailyTime;
  /** After two and five days away, a gentle note; moved forward each time the app opens. */
  comeback: DailyTime;
}

export type ReminderId = keyof ReminderSettings;
export const REMINDER_IDS: ReminderId[] = ['checkIn', 'streak', 'comeback', 'windDown', 'move'];

/** The wind-down reminder comes this long before the target bedtime. */
export const WIND_DOWN_MINUTES = 60;

export const DEFAULT_REMINDERS: ReminderSettings = {
  checkIn: { on: false, hour: 21, minute: 0 },
  windDown: { on: false, hour: 23, minute: 0 },
  move: { on: false, hour: 17, minute: 30 },
  streak: { on: false, hour: 20, minute: 0 },
  comeback: { on: false, hour: 18, minute: 0 },
};

/** The time a reminder actually fires. */
export function fireTime(id: ReminderId, s: DailyTime): { hour: number; minute: number } {
  if (id !== 'windDown') return { hour: s.hour, minute: s.minute };
  const total = (s.hour * 60 + s.minute - WIND_DOWN_MINUTES + 24 * 60) % (24 * 60);
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

export async function loadReminders(): Promise<ReminderSettings> {
  const raw = await store.getSetting('reminders');
  if (!raw) return DEFAULT_REMINDERS;
  try {
    return { ...DEFAULT_REMINDERS, ...(JSON.parse(raw) as Partial<ReminderSettings>) };
  } catch {
    return DEFAULT_REMINDERS;
  }
}

export async function saveReminders(s: ReminderSettings): Promise<void> {
  await store.setSetting('reminders', JSON.stringify(s));
}
