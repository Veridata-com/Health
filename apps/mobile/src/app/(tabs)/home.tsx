/**
 * Today. Until the day is logged, the daily check-in comes first, with one
 * clear button. Then the years gained since tracking started, how many of
 * the last 30 days are logged, the estimate, the biggest change, reminders
 * and backup.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { openSources } from '@/components/ChartCard';
import { useCountUp } from '@/components/CountUp';
import { Icon } from '@/components/icons';
import {
  ComebackCard,
  IntroCard,
  LeagueCard,
  LevelBar,
  LevelChip,
  MonthCard,
  QuestList,
  STREAK_COLOR,
  StreakChip,
  streakText,
  upNext,
  UpNextCard,
  WeekStrip,
} from '@/components/retention';
import { factorColor } from '@/components/parts';
import { signed, StepBar } from '@/components/tracking';
import { Button, Card, Eyebrow, GlowCard, Label, Reveal, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { factorOf, isCountry, resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { useRetention } from '@/retention/useRetention';
import { lastWeek } from '@/retention/engine';
import type { RetentionState } from '@/retention/engine';
import { fireTime, loadReminders, REMINDER_IDS } from '@/reminders/settings';
import type { ReminderSettings } from '@/reminders/settings';
import { store } from '@/storage/db';
import { chapterColors, chapterGradient, colors, space, withAlpha } from '@/theme';
import { addDays, dayKey, dayStreak, meetsTarget, WINDOW_DAYS } from '@/tracking/habits';
import type { Habit, HabitStatus } from '@/tracking/habits';
import { dateText, habitName, timeText, unitText, valueText } from '@/tracking/format';
import type { Units } from '@/units';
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
  const { today, checkIns, habits, tracked } = useTracking();
  const estimate = useTrackedEstimate();
  const retention = useRetention();
  const { activity } = useTracking();
  const [introSeen, setIntroSeen] = useState(true);
  useEffect(() => {
    store.getSetting('loopIntro').then((v) => setIntroSeen(v === '1'));
  }, []);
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
  const dayDone = daily.length > 0 && doneCount === daily.length;
  const streak = retention?.state.streak ?? dayStreak(checkIns, daily.map((h) => h.id), today);
  const from = addDays(today, -(WINDOW_DAYS - 1));
  const daysLogged = new Set(checkIns.filter((c) => c.day >= from && c.day <= today).map((c) => c.day)).size;
  const top = base.levers.ranked[0];
  const le = estimate.result.lifeExpectancy;
  const sinceQuiz = le.p50 - base.result.lifeExpectancy.p50;
  const next = reminders ? nextReminder(reminders) : null;
  const anyCounts = tracked.status.some((s) => s.counts);
  const coming = upNext(habits, tracked.status);
  // The recap of last week shows from Monday to Wednesday until it is opened.
  const weekday = (new Date().getDay() + 6) % 7;
  const recapWeek = retention ? lastWeek(retention.state) : null;
  const recapSeen = retention ? Object.entries(activity).some(([d, a]) => d >= retention.state.week.start && a.includes('recap')) : true;
  const showRecap = !!recapWeek && !recapSeen && weekday <= 2;

  const checkin = (
    <CheckInCard
      habits={habits}
      todays={todays}
      status={tracked.status}
      doneCount={doneCount}
      dailyCount={daily.length}
      dayDone={dayDone}
      units={units}
      metFor={(h, v) => meetsTarget(h.id, v, factorOf(country, h.factor), answers)}
    />
  );
  const hero = (
    <GlowCard gradient={chapterGradient('you')}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('home.gained')} ${signed(gain.p50)}. ${t('home.gainedRange', { low: signed(gain.p10), high: signed(gain.p90) })}`}
        onPress={() => openSources('tracking')}
        style={{ gap: space(1) }}
      >
        <Eyebrow label={t('home.gained')} color={chapterColors.you} />
        <View style={styles.heroRow}>
          <Label variant="hero" color={colors.text}>
            {signed(counted)}
          </Label>
          <Label variant="headline" color={colors.textSecondary} style={{ marginBottom: space(1.5) }}>
            {t('home.years')}
          </Label>
        </View>
        <Label variant="caption" color={colors.textSecondary}>
          {anyCounts ? t('home.gainedRange', { low: signed(gain.p10), high: signed(gain.p90) }) : t('home.noGainYet')}
        </Label>
      </Pressable>
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Label variant="title">{num(daysLogged)}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('home.daysLogged', { total: WINDOW_DAYS })}
          </Label>
        </View>
        <View style={styles.statRule} />
        <View style={styles.stat}>
          <Label variant="title">{num(streak)}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('home.inARow')}
          </Label>
        </View>
      </View>
    </GlowCard>
  );

  return (
    <Screen tabs chapter="you" corner="movement">
      <Reveal index={0}>
        <View style={{ gap: space(1.5) }}>
          <View style={styles.header}>
            {retention ? <StreakChip state={retention.state} onPress={() => router.navigate('/progress' as Href)} /> : null}
            {retention ? <LevelChip state={retention.state} onPress={() => router.push('/milestones' as Href)} /> : null}
            <View style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} hitSlop={8} onPress={() => router.push('/settings' as Href)} style={styles.iconButton}>
              <Icon name="settings" color={colors.textSecondary} size={22} />
            </Pressable>
          </View>
          <View style={{ gap: 2 }}>
            <Label variant="caption" color={colors.textSecondary}>
              {dateText(today)}
            </Label>
            <Label variant="title">{greeting()}</Label>
          </View>
        </View>
      </Reveal>

      {!introSeen && retention ? (
        <Reveal index={1}>
          <IntroCard
            onDismiss={() => {
              setIntroSeen(true);
              store.setSetting('loopIntro', '1');
            }}
          />
        </Reveal>
      ) : null}

      {retention?.state.comebackReady && !dayDone ? (
        <Reveal index={1}>
          <ComebackCard onStart={() => router.push('/checkin' as Href)} />
        </Reveal>
      ) : null}

      {showRecap ? (
        <Reveal index={1}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/recap' as Href)}>
            <RecapCard />
          </Pressable>
        </Reveal>
      ) : null}

      {/* An open day puts the check-in first; a finished one puts the result first. */}
      <Reveal index={1}>{dayDone ? hero : checkin}</Reveal>

      {retention ? (
        <Reveal index={2}>
          <Card>
            <QuestList quests={retention.state.today.quests} habits={habits} topLever={top?.factor ?? null} chest={retention.state.today.chest} />
          </Card>
        </Reveal>
      ) : null}

      {retention ? (
        <Reveal index={3}>
          <LoopCard state={retention.state} today={today} />
        </Reveal>
      ) : null}

      {retention ? (
        <Reveal index={3}>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/progress' as Href)}>
            <LeagueCard state={retention.state} today={today} />
          </Pressable>
        </Reveal>
      ) : null}

      {coming ? (
        <Reveal index={4}>
          <UpNextCard next={coming} />
        </Reveal>
      ) : null}

      <Reveal index={5}>{dayDone ? checkin : hero}</Reveal>

      <Reveal index={6}>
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
        <Reveal index={7}>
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

      <Reveal index={8}>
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

/**
 * The daily check-in on Today: what is logged, what is left, and one button
 * that starts or continues the check-in. Each row opens that one question.
 */
function CheckInCard({
  habits,
  todays,
  status,
  doneCount,
  dailyCount,
  dayDone,
  units,
  metFor,
}: {
  habits: Habit[];
  todays: Map<string, number>;
  status: HabitStatus[];
  doneCount: number;
  dailyCount: number;
  dayDone: boolean;
  units: Units;
  metFor: (h: Habit, value: number) => boolean;
}) {
  const open = (habit?: string) => router.push((habit ? { pathname: '/checkin', params: { habit } } : '/checkin') as Href);
  const title = dayDone ? t('home.checkinDone') : doneCount === 0 ? t('home.checkinStart', { count: habits.length }) : t('home.checkinPart', { done: doneCount, total: dailyCount });
  return (
    <View style={[styles.checkin, !dayDone && { borderColor: withAlpha(chapterColors.you, 0.55) }]}>
      <View style={{ gap: space(1) }}>
        <Eyebrow label={t('home.checkinEyebrow')} color={chapterColors.you} />
        <Label variant="title">{title}</Label>
        {!dayDone ? (
          <Label variant="caption" color={colors.textSecondary}>
            {t('home.checkinWhy')}
          </Label>
        ) : null}
      </View>
      <StepBar segments={habits.filter((h) => h.daily).map((h) => ({ key: h.id, color: chapterColors[h.chapter], done: todays.has(h.id) }))} />
      <View>
        {habits.map((h) => {
          const v = todays.get(h.id);
          const st = status.find((x) => x.habit === h.id);
          const met = v !== undefined && metFor(h, v);
          return (
            <Pressable
              key={h.id}
              accessibilityRole="button"
              accessibilityLabel={`${habitName(h.id)}: ${v !== undefined ? valueText(h, v, units) : t('home.notLogged')}`}
              onPress={() => open(h.id)}
              style={styles.habitRow}
            >
              <View style={[styles.habitMark, { backgroundColor: v !== undefined ? chapterColors[h.chapter] : 'transparent', borderColor: chapterColors[h.chapter] }]} />
              <View style={{ flex: 1, gap: 2 }}>
                <Label variant="body">{habitName(h.id)}</Label>
                {st ? (
                  <Label variant="micro" color={st.counts ? chapterColors[h.chapter] : colors.textTertiary}>
                    {statusText(h, st)}
                  </Label>
                ) : null}
              </View>
              <Label variant="body" color={v !== undefined ? colors.text : colors.textTertiary}>
                {v !== undefined ? (h.kind === 'yesNo' ? valueText(h, v, units) : `${valueText(h, v, units)} ${unitText(h, units)}`) : h.daily ? t('home.notLogged') : t('home.optional')}
              </Label>
              {met ? <Icon name="check" color={chapterColors[h.chapter]} size={16} stroke={2.4} /> : <Icon name="chevron" color={colors.textTertiary} size={16} />}
            </Pressable>
          );
        })}
      </View>
      {dayDone ? (
        <Button label={t('home.checkinEdit')} variant="outline" color={colors.text} onPress={() => open()} />
      ) : (
        <Button label={doneCount === 0 ? t('home.checkinGo') : t('home.checkinContinue')} gradient={chapterGradient('you')} onPress={() => open()} />
      )}
    </View>
  );
}

/**
 * The streak and what today means for it, the week so far and the level.
 * When yesterday was missed and nothing covered it, one tap logs it.
 */
function LoopCard({ state, today }: { state: RetentionState; today: string }) {
  const yesterday = addDays(today, -1);
  const line = state.pausedToday
    ? t('retention.pause.pausedToday')
    : state.repairable
    ? t('retention.streakRepair')
    : state.today.full
      ? t('retention.streakSafe')
      : state.streak > 0
        ? t('retention.streakAtRisk', { count: state.streak })
        : t('retention.streakNone');
  return (
    <Card>
      <View style={styles.rowHead}>
        <Icon name="flame" color={state.streak > 0 ? STREAK_COLOR : colors.textTertiary} size={26} stroke={2} />
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="headline">{state.streak > 0 ? streakText(state.streak) : t('retention.streakShort')}</Label>
          <Label variant="caption" color={state.atRisk || state.repairable ? STREAK_COLOR : colors.textSecondary}>
            {line}
          </Label>
        </View>
      </View>
      {state.repairable ? (
        <Button label={t('retention.streakRepairButton')} variant="outline" color={STREAK_COLOR} onPress={() => router.push({ pathname: '/checkin', params: { date: yesterday } } as Href)} />
      ) : null}
      <WeekStrip state={state} today={today} />
      <View style={styles.rule} />
      <LevelBar state={state} />
      <View style={styles.rule} />
      <MonthCard state={state} />
      <Pressable accessibilityRole="button" onPress={() => router.push('/pause' as Href)} hitSlop={8} style={styles.rowHead}>
        <View style={styles.pauseBars}>
          <View style={styles.pauseBar} />
          <View style={styles.pauseBar} />
        </View>
        <Label variant="caption" color={colors.textSecondary} style={{ flex: 1, textDecorationLine: 'underline' }}>
          {state.activePause
            ? state.activePause.from <= today
              ? t('retention.pause.active', { date: dateText(state.activePause.to, 'short') })
              : t('retention.pause.upcoming', { date: dateText(state.activePause.from, 'short') })
            : t('retention.pause.open')}
        </Label>
      </Pressable>
    </Card>
  );
}

/** Last week's recap, waiting to be opened. */
function RecapCard() {
  const color = chapterColors.money;
  return (
    <GlowCard gradient={chapterGradient('substances')}>
      <View style={styles.rowHead}>
        <View style={{ flex: 1, gap: 2 }}>
          <Eyebrow label={t('retention.recap.card')} color={color} />
          <Label variant="headline">{t('retention.recap.cardHelp')}</Label>
        </View>
        <Icon name="chevron" color={color} size={20} />
      </View>
    </GlowCard>
  );
}

/** Whether a habit's check-ins count in the estimate yet, and if not, what is missing. */
function statusText(h: Habit, s: HabitStatus): string {
  if (s.counts) return t('home.counts');
  if (h.id === 'smokeFree') return t('home.smokeNeeds', { days: s.streak ?? 0, min: 30 });
  if (h.daily) return t('home.needs', { days: s.days, min: 7 });
  return h.id === 'fitness' ? t('home.fitnessNeeds') : t('home.weightNeeds');
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  iconButton: { width: 44, height: 44, borderWidth: 1, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface1 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space(1.5) },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space(2), marginTop: space(1) },
  stat: { flex: 1, gap: 2 },
  statRule: { width: 1, backgroundColor: colors.hairline, marginHorizontal: space(2) },
  checkin: { borderWidth: 1, borderColor: colors.hairline, backgroundColor: withAlpha(colors.surface1, 0.9), padding: space(3), gap: space(2.5) },
  habitRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingVertical: space(1.5), borderTopWidth: 1, borderTopColor: withAlpha(colors.hairline, 0.7) },
  habitMark: { width: 10, height: 10, borderWidth: 1.5 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  twoUp: { flexDirection: 'row', gap: space(2) },
  rule: { height: 1, backgroundColor: colors.hairline },
  pauseBars: { flexDirection: 'row', gap: 3 },
  pauseBar: { width: 3, height: 12, backgroundColor: colors.textTertiary },
  small: { gap: space(1), minHeight: 132 },
});
