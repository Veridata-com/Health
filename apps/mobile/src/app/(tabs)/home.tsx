/**
 * The Path tab. The path comes first: one round node per task, a day at a
 * time, so there is always one clear next thing to do and the parts that
 * open later are in sight. Under it sit today's check-in, the next habit
 * about to count, last week's recap, a way back after a break and a nudge
 * to back up.
 */
import { now } from '@/dev/clock';
import { MissingAnswers } from '@/components/MissingAnswers';
import { router } from 'expo-router';
import { NunioSays } from '@/components/NunioSays';
import { NunioCareCard } from '@/components/care/NunioCareCard';
import { playSound } from '@/sound';
import type { Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { goToFeature, useLockSheet, useOpenFeature } from '@/components/journey';
import { Path } from '@/components/Path';
import { ComebackCard, STREAK_COLOR } from '@/components/retention';
import { Button, Card, Eyebrow, GlowCard, Label, Reveal, Screen } from '@/components/ui';
import { TopBar } from '@/components/TopBar';
import { t } from '@/i18n';
import { buildPath, LAST_UNLOCK_DAY, newlyUnlocked } from '@/journey/engine';
import type { PathNode } from '@/journey/engine';
import { useJourney } from '@/journey/useJourney';
import { factorOf, isCountry, resultsFor } from '@/model/run';
import { greetingFor, useUsername } from '@/profile/useUsername';
import { useQuiz } from '@/quiz/store';
import { lastWeek } from '@/retention/engine';
import { useRetention } from '@/retention/useRetention';
import { store } from '@/storage/db';
import { chapterColors, colors, jobs, space, withAlpha } from '@/theme';
import { addDays, daysBetween, dayKey, meetsTarget } from '@/tracking/habits';
import type { Habit, HabitId, HabitStatus } from '@/tracking/habits';
import { dateText, habitName, unitText, valueText } from '@/tracking/format';
import { useTracking, useTrackedEstimate } from '@/tracking/TrackingProvider';
import type { Units } from '@/units';
import { useUnits } from '@/units/UnitsProvider';
import { habitHeadline, useWorths, worthForHabit, Years } from '@/years';
import type { WorthContext } from '@/years';
import type { Percentiles } from '@vitalic/engine';

/** Days after the last backup before the nudge comes back. */
const BACKUP_NUDGE_DAYS = 30;

/**
 * What a path task is worth: a themed week's habit, the top change, or for a
 * check-in the daily habit worth the most. Tasks with no habit behind them
 * (chests, recap, share) have none.
 */
function taskWorth(node: PathNode, theme: HabitId | undefined, top: Percentiles | null, ctx: WorthContext): { value: Percentiles; habit?: HabitId } | null {
  if (theme) {
    const w = worthForHabit(theme, ctx);
    return w ? { value: w, habit: theme } : null;
  }
  if (node.task === 'topChange') return top ? { value: top } : null;
  if (node.task !== 'checkIn' && node.task !== 'logOne') return null;
  let best: { value: Percentiles; habit: HabitId } | null = null;
  for (const id of ctx.daily) {
    const w = worthForHabit(id, ctx);
    if (w && (!best || w.p50 > best.value.p50)) best = { value: w, habit: id };
  }
  return best;
}

export default function Home() {
  const { answers } = useQuiz();
  const { units } = useUnits();
  const { today, checkIns, habits, tracked, activity } = useTracking();
  const { name } = useUsername();
  const worths = useWorths();
  useTrackedEstimate();
  const retention = useRetention();
  const journey = useJourney();
  const showLock = useLockSheet();
  const openFeature = useOpenFeature();
  const base = useMemo(() => resultsFor(answers), [answers]);
  const [lastBackup, setLastBackup] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    store.getSetting('lastBackup').then(setLastBackup);
  }, []);

  const daily = useMemo(() => habits.filter((h) => h.daily), [habits]);
  const todays = useMemo(() => new Map(checkIns.filter((c) => c.day === today).map((c) => [c.habit, c.value])), [checkIns, today]);
  const doneCount = daily.filter((h) => todays.has(h.id)).length;
  const path = useMemo(() => {
    const days = retention?.state.days ?? [];
    return buildPath({
      days: journey.days,
      today,
      todayShare: daily.length > 0 ? doneCount / daily.length : 0,
      activity,
      points: Object.fromEntries(days.map((d) => [d.day, d.xp])),
      chests: days.filter((d) => d.chest).map((d) => d.day),
      daily: daily.map((h) => h.id),
    });
  }, [journey.days, today, daily, doneCount, activity, retention]);

  if (!isCountry(answers.country) || !base || !tracked) {
    return (
      <MissingAnswers tabs />
    );
  }
  const country = answers.country;
  const dayDone = daily.length > 0 && doneCount === daily.length;
  const top = base.levers.ranked[0] ?? base.levers.unranked[0];
  const state = retention?.state ?? null;
  // Last week's recap shows from Monday to Wednesday until it is opened.
  const weekday = (now().getDay() + 6) % 7;
  const recapSeen = state ? Object.entries(activity).some(([d, a]) => d >= state.week.start && a.includes('recap')) : true;
  const showRecap = !!state && !!lastWeek(state) && !recapSeen && weekday <= 2 && journey.unlocked('recap');
  const backupDue = lastBackup !== undefined && journey.day >= 3 && (!lastBackup || daysBetween(dayKey(new Date(lastBackup)), today) >= BACKUP_NUDGE_DAYS);

  const onNode = (node: PathNode) => {
    if (node.state === 'locked') {
      showLock({ day: node.day, feature: node.day <= LAST_UNLOCK_DAY ? newlyUnlocked(node.day - 1, node.day)[0] : undefined });
      return;
    }
    if (node.type === 'chest') return router.navigate('/quests' as Href);
    if (node.type === 'checkpoint') return openFeature('recap');
    switch (node.task) {
      case 'logOne':
      case 'checkIn':
        // Today is logged: the next check-in opens tomorrow, so there is nothing to log yet.
        if (node.waiting) return showLock({ day: journey.day + 1 });
        return router.push('/checkin' as Href);
      case 'topChange':
        return top ? router.push({ pathname: '/lever/[id]', params: { id: top.factor } } as Href) : goToFeature('result');
      case 'topCause':
        return openFeature('causes');
      case 'whatIf':
        return openFeature('whatIf');
      case 'points':
      case 'chest':
        return router.navigate('/quests' as Href);
      case 'share':
        return openFeature('share');
      case 'recap':
        return openFeature('recap');
    }
  };

  return (
    <Screen tabs>
      <Reveal index={0}>
        <View style={{ gap: space(1.5) }}>
          <TopBar state={state} />
          <View style={{ gap: 2 }}>
            <Label variant="caption" color={colors.textSecondary}>
              {dateText(today)}
            </Label>
            <Label variant="title">{greetingFor(name, now())}</Label>
          </View>
        </View>
      </Reveal>

      <Reveal index={1}>
        <NunioCareCard />
      </Reveal>

      <Reveal index={1}>
        <Path
          path={path}
          onPress={onNode}
          renderWorth={(n) => {
            const theme = path.sections.find((sec) => sec.nodes.includes(n))?.theme;
            const w = worths.ready ? taskWorth(n, theme, top?.yearsGained ?? null, worths) : null;
            return w ? <Years value={w.value} source="path" headline={w.habit ? habitHeadline(w.habit) : t('years.headline.lever')} pressable={false} /> : null;
          }}
        />
      </Reveal>

      {state?.comebackReady && !dayDone ? (
        <Reveal index={2}>
          <ComebackCard onStart={() => router.push('/checkin' as Href)} />
        </Reveal>
      ) : null}

      {state?.repairable ? (
        <Reveal index={2}>
          <Card tint={STREAK_COLOR}>
            <Label variant="body">{t('retention.streakRepair')}</Label>
            <Button label={t('retention.streakRepairButton')} job="streak" onPress={() => router.push({ pathname: '/checkin', params: { date: addDays(today, -1) } } as Href)} />
          </Card>
        </Reveal>
      ) : null}

      {state && state.days.find((d) => d.day === addDays(today, -1))?.frozen && !dayDone ? (
        <Reveal index={2}>
          <FreezeNote streak={state.streak} />
        </Reveal>
      ) : null}

      {state?.earnBack && !state.repairable ? (
        <Reveal index={2}>
          <Card tint={STREAK_COLOR}>
            <NunioSays
              line={state.earnBack.left === 1 ? t('nunio.earnBack.one', { count: state.earnBack.streak }) : t('nunio.earnBack.more', { count: state.earnBack.streak, days: state.earnBack.left })}
              pose="unhinged"
              width={100}
              side
            />
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={2}>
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
      </Reveal>

      {showRecap ? (
        <Reveal index={3}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/recap' as Href)}>
            <RecapCard />
          </Pressable>
        </Reveal>
      ) : null}

      {backupDue ? (
        <Reveal index={4}>
          <Card onPress={() => router.push('/backup' as Href)} accessibilityLabel={t('home.backupTitle')}>
            <View style={styles.rowHead}>
              <Icon name="shield" color={jobs.drops.text} size={24} />
              <View style={{ flex: 1, gap: 2 }}>
                <Label variant="headline">{t('home.backupTitle')}</Label>
                <Label variant="caption" color={colors.textSecondary}>
                  {lastBackup ? t('home.backupLast', { date: dateText(dayKey(new Date(lastBackup)), 'short') }) : t('home.backupNever')}
                </Label>
              </View>
              <Icon name="chevron" color={colors.textTertiary} size={18} />
            </View>
          </Card>
        </Reveal>
      ) : null}

      <Label variant="caption" color={colors.textSecondary}>
        {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
      </Label>
    </Screen>
  );
}

/**
 * Today's check-in: what is logged, what is left, and one button that
 * starts or continues it. Each row opens that one question.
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
    <Card style={!dayDone ? { borderColor: withAlpha(chapterColors.you, 0.55) } : undefined}>
      <View style={{ gap: space(1) }}>
        <Label variant="title">{title}</Label>
        {!dayDone ? (
          <Label variant="caption" color={colors.textSecondary}>
            {t('home.checkinWhy')}
          </Label>
        ) : null}
      </View>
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
        <Button label={t('home.checkinEdit')} variant="outline" onPress={() => open()} />
      ) : (
        <Button label={doneCount === 0 ? t('home.checkinGo') : t('home.checkinContinue')} job="action" onPress={() => open()} />
      )}
    </Card>
  );
}

/** Last week's recap, waiting to be opened. */
function RecapCard() {
  const color = chapterColors.money;
  return (
    <GlowCard gradient={[color, color]}>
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
  habitRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingVertical: space(1.5), borderTopWidth: 2, borderTopColor: colors.hairline },
  habitMark: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
});

/** Yesterday was covered by a freeze: Nunio in the scarf, with the ice crack once. */
function FreezeNote({ streak }: { streak: number }) {
  useEffect(() => {
    playSound('crack', 0.4);
  }, []);
  return (
    <Card tint={jobs.freeze.fill}>
      <NunioSays line={t('nunio.frozen', { count: streak })} pose="frozen" width={100} side />
    </Card>
  );
}
