/**
 * Schedules the reminders as daily local notifications on the phone.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { fireTime, loadReminders, REMINDER_IDS } from './settings';
import type { ReminderSettings } from './settings';

export const remindersSupported = true;

const CHANNEL = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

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
