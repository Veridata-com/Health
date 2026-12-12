/**
 * Reminders: daily local notifications at times the person sets. The
 * wind-down reminder comes 60 minutes before the bedtime set here.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Icon } from '@/components/icons';
import { RoundButton } from '@/components/quizInputs';
import { Button, Card, Label, Reveal, Screen, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { applyReminders, remindersSupported } from '@/reminders';
import { DEFAULT_REMINDERS, fireTime, loadReminders, REMINDER_IDS, saveReminders, WIND_DOWN_MINUTES } from '@/reminders/settings';
import type { ReminderId, ReminderSettings } from '@/reminders/settings';
import { chapterColors, colors, space, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';
import { timeText } from '@/tracking/format';

const CHAPTER: Record<ReminderId, ChapterId> = { checkIn: 'you', windDown: 'sleep', move: 'movement' };
const STEP = 15;

function shift(hour: number, minute: number, by: number) {
  const total = (hour * 60 + minute + by + 1440) % 1440;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

export default function Reminders() {
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_REMINDERS);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    loadReminders().then(setSettings);
  }, []);

  const update = async (id: ReminderId, patch: Partial<ReminderSettings[ReminderId]>) => {
    const next = { ...settings, [id]: { ...settings[id], ...patch } };
    setSettings(next);
    await saveReminders(next);
    const result = await applyReminders(next);
    setDenied(result === 'denied');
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
                <Icon name="bell" color={s.on ? color : colors.textTertiary} size={22} />
                <View style={{ flex: 1 }}>
                  <Label variant="headline">{name}</Label>
                  <Label variant="caption" color={colors.textSecondary}>
                    {t(`reminders.${id}.help` as StringKey)}
                  </Label>
                </View>
                <Switch
                  accessibilityLabel={name}
                  value={s.on}
                  disabled={!remindersSupported}
                  onValueChange={(on) => update(id, { on })}
                  trackColor={{ true: color, false: colors.surface2 }}
                  thumbColor={colors.text}
                />
              </View>
              <View style={styles.time}>
                <RoundButton sign="−" color={color} label="−" onPress={() => update(id, shift(s.hour, s.minute, -STEP))} />
                <Pressable accessibilityRole="text" style={{ flex: 1, alignItems: 'center' }}>
                  <Label variant="caption" color={colors.textSecondary}>
                    {id === 'windDown' ? t('reminders.bedtime') : t('reminders.time')}
                  </Label>
                  <Label variant="display" color={s.on ? colors.text : colors.textSecondary}>
                    {timeText(s.hour, s.minute)}
                  </Label>
                </Pressable>
                <RoundButton sign="+" color={color} label="+" onPress={() => update(id, shift(s.hour, s.minute, STEP))} />
              </View>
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
  time: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
});
