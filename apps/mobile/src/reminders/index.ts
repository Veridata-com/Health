/**
 * Schedules the reminders as daily local notifications on the phone.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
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
  for (const id of wanted) {
    const { hour, minute } = fireTime(id, s[id]);
    if (id === 'comeback') {
      // Counted from today, or from the end of a pause; opening the app moves them on again.
      const from = streakContext.pauseEnd && streakContext.pauseEnd > streakContext.today ? streakContext.pauseEnd : streakContext.today;
      for (const after of COMEBACK_AFTER) {
        const at = parseDay(addDays(from, after));
        at.setHours(hour, minute, 0, 0);
        await Notifications.scheduleNotificationAsync({
          content: { title: t('reminders.comeback.title'), body: t(after === COMEBACK_AFTER[0] ? 'reminders.comeback.body' : 'reminders.comeback.bodyLater') },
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
            title: keep ? t('reminders.streak.titleCount', { count: streakContext.streak }) : t('reminders.streak.title'),
            body: t('reminders.streak.body'),
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
      }
      continue;
    }
    await Notifications.scheduleNotificationAsync({
      content: { title: t(`reminders.${id}.title` as StringKey), body: t(`reminders.${id}.body` as StringKey) },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL },
    });
  }
  return 'ok';
}

/** Schedules again in the current language, for example after a language change. */
export async function refreshReminders(): Promise<void> {
  await applyReminders(await loadReminders());
}
