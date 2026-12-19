/**
 * Schedules the reminders as daily local notifications on the phone.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { store } from '@/storage/db';
import { addDays, dayKey, parseDay } from '@/tracking/habits';
import { fireTime, loadReminders, REMINDER_IDS } from './settings';
import type { ReminderSettings } from './settings';

export const remindersSupported = true;

const CHANNEL = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Days ahead the streak reminder is scheduled; the app refreshes them each time it opens. */
const STREAK_DAYS_AHEAD = 7;

/** Today's streak, so the streak reminder skips a day that is already logged. */
let streakContext: StreakContext = { today: dayKey(new Date()), doneToday: false, streak: 0, pauseEnd: null };

/**
 * Nunio's late notes on an evening when today is still open: cheeky at
 * 21:30, unhinged at 23:15. Only those later than the user's own time fire,
 * so an evening holds three notes at most.
 */
const NUNIO_LATE: { minutes: number; key: 'nunio1' | 'nunio2' }[] = [
  { minutes: 21 * 60 + 30, key: 'nunio1' },
  { minutes: 23 * 60 + 15, key: 'nunio2' },
];

/** Days away after which the come-back notes fire. */
const COMEBACK_AFTER = [2, 5];

interface StreakContext {
  today: string;
  doneToday: boolean;
  streak: number;
  /** Last day of a pause under way or booked, so no note fires during it. */
  pauseEnd: string | null;
}

export function setStreakContext(next: StreakContext): void {
  streakContext = next;
}

/** The named text when there is a name, else the plain one. Notifications never show a years number. */
function named(name: string | null, plain: StringKey, withName: StringKey, values: Record<string, string | number> = {}): string {
  return name ? t(withName, { ...values, name }) : t(plain, values);
}

/** Replaces every scheduled reminder with the ones switched on. */
export async function applyReminders(s: ReminderSettings): Promise<'ok' | 'denied' | 'unsupported'> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const wanted = REMINDER_IDS.filter((id) => s[id].on);
  if (wanted.length === 0) return 'ok';
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return 'denied';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: t('reminders.channel'), importance: Notifications.AndroidImportance.DEFAULT });
  }
  // Read on every apply, so a changed name shows from the next schedule on.
  const name = await store.getSetting('username');
  const careOn = (await store.getSetting('nunioCareOn')) !== '0';
  for (const id of wanted) {
    const { hour, minute } = fireTime(id, s[id]);
    if (id === 'comeback') {
      // Counted from today, or from the end of a pause; opening the app moves them on again.
      const from = streakContext.pauseEnd && streakContext.pauseEnd > streakContext.today ? streakContext.pauseEnd : streakContext.today;
      for (const after of COMEBACK_AFTER) {
        const at = parseDay(addDays(from, after));
        at.setHours(hour, minute, 0, 0);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: named(name, 'reminders.comeback.title', 'reminders.comeback.titleNamed'),
            body: after === COMEBACK_AFTER[0] ? named(name, 'reminders.comeback.body', 'reminders.comeback.bodyNamed') : t('reminders.comeback.bodyLater'),
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
      }
      continue;
    }
    if (id === 'streak') {
      // One notification per evening, never on a day that is already logged.
      const now = new Date();
      for (let k = 0; k < STREAK_DAYS_AHEAD; k++) {
        const day = addDays(streakContext.today, k);
        if (k === 0 && streakContext.doneToday) continue;
        if (streakContext.pauseEnd && day <= streakContext.pauseEnd) continue;
        const at = parseDay(day);
        at.setHours(hour, minute, 0, 0);
        if (at <= now) continue;
        const keep = k === 0 && streakContext.streak > 0;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: keep
              ? named(name, 'reminders.streak.titleCount', 'reminders.streak.titleCountNamed', { count: streakContext.streak })
              : named(name, 'reminders.streak.title', 'reminders.streak.titleNamed'),
            body: named(name, 'reminders.streak.body', 'reminders.streak.bodyNamed'),
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
        // Nunio gets louder as midnight gets closer; the next check-in cancels these with the rest.
        for (const late of NUNIO_LATE) {
          if (late.minutes <= hour * 60 + minute) continue;
          const lateAt = parseDay(day);
          lateAt.setHours(Math.floor(late.minutes / 60), late.minutes % 60, 0, 0);
          if (lateAt <= now) continue;
          await Notifications.scheduleNotificationAsync({
            content: {
              title: keep ? t(`reminders.streak.${late.key}.titleCount`, { count: streakContext.streak }) : t(`reminders.streak.${late.key}.title`),
              body: t(`reminders.streak.${late.key}.body`),
            },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: lateAt, channelId: CHANNEL },
          });
        }
      }
      continue;
    }
    // With Nunio's rescues on, the daily nudge comes from him: one note, never an extra one.
    const body = id === 'checkIn' && careOn ? t('reminders.checkIn.bodyNunio') : t(`reminders.${id}.body`);
    await Notifications.scheduleNotificationAsync({
      content: { title: named(name, `reminders.${id}.title`, `reminders.${id}.titleNamed`), body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL },
    });
  }
  return 'ok';
}

/** Schedules again in the current language, for example after a language change. */
export async function refreshReminders(): Promise<void> {
  await applyReminders(await loadReminders());
}
