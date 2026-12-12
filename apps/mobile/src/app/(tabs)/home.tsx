/**
 * Today: the years gained since tracking started, today's one-tap check-ins,
 * the estimate as it stands, the biggest change, reminders and backup.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { openSources } from '@/components/ChartCard';
import { useCountUp } from '@/components/CountUp';
import { Icon } from '@/components/icons';
import { factorColor } from '@/components/parts';
import { HabitCard, signed, TodayRing } from '@/components/tracking';
import { Card, GlowCard, Label, Pill, Reveal, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { factorOf, isCountry, resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { fireTime, loadReminders, REMINDER_IDS } from '@/reminders/settings';
import type { ReminderSettings } from '@/reminders/settings';
import { store } from '@/storage/db';
import { chapterColors, chapterGradient, colors, space } from '@/theme';
import { dayKey, dayStreak, startValue } from '@/tracking/habits';
import { dateText, timeText } from '@/tracking/format';
import { useTracking, useTrackedEstimate } from '@/tracking/TrackingProvider';
import { useUnits } from '@/units/UnitsProvider';

function greeting(): string {
  const h = new Date().getHours();
  return t(h < 12 ? 'home.morning' : h < 18 ? 'home.afternoon' : 'home.evening');
}

/** The next reminder to fire today or tomorrow, as a time. */
function nextReminder(s: ReminderSettings): string | null {
  const now = new Date();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const times = REMINDER_IDS.filter((id) => s[id].on)
    .map((id) => fireTime(id, s[id]))
    .map((f) => ({ ...f, m: f.hour * 60 + f.minute }))
    .sort((a, b) => ((a.m - minutesNow + 1440) % 1440) - ((b.m - minutesNow + 1440) % 1440));
  const first = times[0];
  return first ? timeText(first.hour, first.minute) : null;
}

export default function Today() {
  const { answers } = useQuiz();
  const { units } = useUnits();
  const { today, checkIns, habits, tracked, log, clear } = useTracking();
  const estimate = useTrackedEstimate();
  const base = useMemo(() => resultsFor(answers), [answers]);
  const [reminders, setReminders] = useState<ReminderSettings | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);

  useEffect(() => {
    loadReminders().then(setReminders);
    store.getSetting('lastBackup').then(setLastBackup);
  }, []);

  const gain = estimate?.gain ?? { p10: 0, p50: 0, p90: 0 };
  const counted = useCountUp(gain.p50);
  if (!isCountry(answers.country) || !base || !estimate || !tracked) {
    return (
      <Screen tabs>
        <Label variant="body">{t('results.missing')}</Label>
      </Screen>
    );
  }
  const country = answers.country;

  const todays = new Map(checkIns.filter((c) => c.day === today).map((c) => [c.habit, c.value]));
  const daily = habits.filter((h) => h.daily);
  const doneCount = daily.filter((h) => todays.has(h.id)).length;
  const streak = dayStreak(checkIns, daily.map((h) => h.id), today);
  const lastValue = (id: (typeof habits)[number]['id']) => [...checkIns].reverse().find((c) => c.habit === id)?.value;
  const top = base.levers.ranked[0];
  const le = estimate.result.lifeExpectancy;
  const sinceQuiz = le.p50 - base.result.lifeExpectancy.p50;
  const next = reminders ? nextReminder(reminders) : null;
  const anyCounts = tracked.status.some((s) => s.counts);

  return (
    <Screen tabs chapter="you" corner="movement">
      <Reveal index={0}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Label variant="caption" color={colors.textSecondary}>
              {dateText(today)}
            </Label>
            <Label variant="title">{greeting()}</Label>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} hitSlop={8} onPress={() => router.push('/settings' as Href)} style={styles.iconButton}>
            <Icon name="settings" color={colors.textSecondary} size={22} />
          </Pressable>
        </View>
      </Reveal>

      <Reveal index={1}>
        <GlowCard gradient={chapterGradient('you')} style={{ alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('home.gained')} ${signed(gain.p50)}. ${t('home.gainedRange', { low: signed(gain.p10), high: signed(gain.p90) })}`}
            onPress={() => openSources('tracking')}
            style={{ alignItems: 'center', gap: space(2) }}
          >
            <TodayRing segments={daily.map((h) => ({ key: h.id, color: chapterColors[h.chapter], done: todays.has(h.id) }))}>
              <Label variant="display" color={chapterColors.you}>
                {signed(counted)}
              </Label>
              <Label variant="caption" color={colors.textSecondary}>
                {t('home.years')}
              </Label>
            </TodayRing>
            <View style={{ alignItems: 'center', gap: space(0.5) }}>
              <Label variant="headline">{t('home.gained')}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {anyCounts ? t('home.gainedRange', { low: signed(gain.p10), high: signed(gain.p90) }) : t('home.noGainYet')}
              </Label>
            </View>
          </Pressable>
          <View style={styles.pills}>
            <Pill label={t('home.checked', { done: doneCount, total: daily.length })} color={chapterColors.you} filled={doneCount === daily.length && daily.length > 0} />
            <View style={styles.streak}>
              <Icon name="flame" color={streak > 0 ? chapterColors.substances : colors.textTertiary} size={16} stroke={1.8} />
              <Label variant="caption" color={streak > 0 ? chapterColors.substances : colors.textTertiary}>
                {streak > 0 ? t('home.streak', { count: streak }) : t('home.streakNone')}
              </Label>
            </View>
          </View>
        </GlowCard>
      </Reveal>

      <Reveal index={2}>
        <Label variant="title">{t('home.todayTitle')}</Label>
      </Reveal>
      {habits.map((h, i) => (
        <Reveal key={h.id} index={3 + i}>
          <HabitCard
            habit={h}
            logged={todays.get(h.id) ?? null}
            suggested={lastValue(h.id) ?? startValue(h.id, answers)}
            status={tracked.status.find((s) => s.habit === h.id)}
            factor={factorOf(country, h.factor)}
            answers={answers}
            units={units}
            onLog={(v) => log(h.id, v)}
            onClear={() => clear(h.id, today)}
          />
        </Reveal>
      ))}

      <Reveal index={4 + habits.length}>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/results' as Href)}>
          <Card>
            <View style={styles.rowHead}>
              <Label variant="headline" style={{ flex: 1 }}>
                {t('home.estimateTitle')}
              </Label>
              <Icon name="chevron" color={colors.textTertiary} size={18} />
            </View>
            <Label variant="display" color={chapterColors.sleep}>
              {t('results.hero', { value: num(le.p50) })}
            </Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('results.range', { low: num(le.p10, 1), high: num(le.p90, 1) })}
            </Label>
            {anyCounts ? (
              <Label variant="caption" color={chapterColors.sleep}>
                {t('home.vsQuiz', { value: signed(sinceQuiz) })}
              </Label>
            ) : null}
          </Card>
        </Pressable>
      </Reveal>

      {top ? (
        <Reveal index={5 + habits.length}>
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/lever/[id]', params: { id: top.factor } } as Href)}>
            <Card>
              <View style={styles.rowHead}>
                <Label variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
                  {t('home.topTitle')}
                </Label>
                <Icon name="chevron" color={colors.textTertiary} size={18} />
              </View>
              <Label variant="headline">{t(`factors.${top.factor}.lever` as StringKey)}</Label>
              <Label variant="body" color={factorColor(country, top.factor)}>
                {t('results.gain', { p50: num(top.yearsGained.p50, 1), p10: num(top.yearsGained.p10, 1), p90: num(top.yearsGained.p90, 1) })}
              </Label>
            </Card>
          </Pressable>
        </Reveal>
      ) : null}

      <Reveal index={6 + habits.length}>
        <View style={styles.twoUp}>
          <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => router.push('/reminders' as Href)}>
            <Card style={styles.small}>
              <Icon name="bell" color={chapterColors.mind} size={22} />
              <Label variant="headline">{t('home.remindersTitle')}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {next ? t('home.remindersOn', { time: next }) : t('home.remindersOff')}
              </Label>
            </Card>
          </Pressable>
          <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => router.push('/backup' as Href)}>
            <Card style={styles.small}>
              <Icon name="shield" color={chapterColors.food} size={22} />
              <Label variant="headline">{t('home.backupTitle')}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {lastBackup ? t('home.backupLast', { date: dateText(dayKey(new Date(lastBackup)), 'short') }) : t('home.backupNever')}
              </Label>
            </Card>
          </Pressable>
        </View>
      </Reveal>

      <Label variant="caption" color={colors.textSecondary}>
        {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5), alignItems: 'center', justifyContent: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: space(0.5) },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  twoUp: { flexDirection: 'row', gap: space(2) },
  small: { gap: space(1), minHeight: 132 },
});
