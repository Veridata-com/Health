/**
 * Reminders: daily local notifications at times the person sets. The
 * wind-down reminder comes 60 minutes before the bedtime set here.
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Ruler } from '@/components/pickers';
import { Button, Card, Label, Reveal, Screen, TextLink, Toggle } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { applyReminders, remindersSupported } from '@/reminders';
import { DEFAULT_REMINDERS, fireTime, loadReminders, REMINDER_IDS, saveReminders, WIND_DOWN_MINUTES } from '@/reminders/settings';
import type { ReminderId, ReminderSettings } from '@/reminders/settings';
import { chapterColors, chapterGradient, colors, space, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';
import { timeText } from '@/tracking/format';

const CHAPTER: Record<ReminderId, ChapterId> = { checkIn: 'you', streak: 'substances', comeback: 'you', windDown: 'sleep', move: 'movement' };
const STEP = 15;
/** Wait this long after the last change before rescheduling, so dragging the ruler does not reschedule on every step. */
const SAVE_DELAY_MS = 400;

export default function Reminders() {
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_REMINDERS);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    loadReminders().then(setSettings);
  }, []);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<ReminderSettings | null>(null);
  const flush = async () => {
    const next = pending.current;
    pending.current = null;
    if (!next) return;
    await saveReminders(next);
    const result = await applyReminders(next);
    setDenied(result === 'denied');
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      flush();
    },
    [],
  );

  const update = (id: ReminderId, patch: Partial<ReminderSettings[ReminderId]>) => {
    setSettings((current) => {
      const next = { ...current, [id]: { ...current[id], ...patch } };
      pending.current = next;
      return next;
    });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  return (
    <Screen chapter="mind" corner="sleep" footer={<Button label={t('common.back')} onPress={() => router.back()} />}>
      <Reveal index={0}>
        <Label variant="title">{t('reminders.title')}</Label>
        <Label variant="body" color={colors.textSecondary}>
          {t('reminders.intro')}
        </Label>
      </Reveal>

      {!remindersSupported ? (
        <Card>
          <Label variant="body">{t('reminders.web')}</Label>
        </Card>
      ) : null}

      {denied ? (
        <Card style={{ borderColor: colors.risk }}>
          <Label variant="body">{t('reminders.denied')}</Label>
          <TextLink label={t('reminders.openSettings')} onPress={() => Linking.openSettings()} />
        </Card>
      ) : null}

      {REMINDER_IDS.map((id, i) => {
        const s = settings[id];
        const color = chapterColors[CHAPTER[id]];
        const fires = fireTime(id, s);
        const name = t(`reminders.${id}.name` as StringKey);
        return (
          <Reveal key={id} index={1 + i}>
            <Card style={s.on ? { borderColor: withAlpha(color, 0.6) } : undefined}>
              <View style={styles.head}>
                <Icon name={id === 'streak' ? 'flame' : 'bell'} color={s.on ? color : colors.textTertiary} size={22} />
                <View style={{ flex: 1 }}>
                  <Label variant="headline">{name}</Label>
                  <Label variant="caption" color={colors.textSecondary}>
                    {t(`reminders.${id}.help` as StringKey)}
                  </Label>
                </View>
                <Toggle label={name} value={s.on} disabled={!remindersSupported} onChange={(on) => update(id, { on })} color={color} />
              </View>
              <View style={styles.time}>
                <Label variant="caption" color={colors.textSecondary}>
                  {id === 'windDown' ? t('reminders.bedtime') : t('reminders.time')}
                </Label>
                <Label variant="display" color={s.on ? colors.text : colors.textSecondary}>
                  {timeText(s.hour, s.minute)}
                </Label>
              </View>
              <Ruler
                value={s.hour * 60 + s.minute}
                min={0}
                max={1440 - STEP}
                step={STEP}
                major={8}
                label={id === 'windDown' ? t('reminders.bedtime') : t('reminders.time')}
                valueText={timeText(s.hour, s.minute)}
                format={(m) => timeText(Math.floor(m / 60), m % 60)}
                gradient={chapterGradient(CHAPTER[id])}
                onChange={(m) => update(id, { hour: Math.floor(m / 60), minute: m % 60 })}
              />
              {id === 'windDown' ? (
                <Label variant="caption" color={color}>
                  {t('reminders.windDown.at', { time: timeText(fires.hour, fires.minute), minutes: WIND_DOWN_MINUTES })}
                </Label>
              ) : null}
            </Card>
          </Reveal>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  time: { alignItems: 'center' },
});
