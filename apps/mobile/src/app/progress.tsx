/**
 * Progress: years gained and the estimate over time, the streak, and each
 * habit's days on target in week and month views. Every point opens the
 * check-ins behind it; every day opens that day's check-ins.
 */
import { MissingAnswers } from '@/components/MissingAnswers';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { QuestBanner } from '@/components/QuestBanner';
import { BackBar } from '@/components/BackBar';
import { SourcesButton } from '@/components/ChartCard';
import { Gate } from '@/components/journey';
import { FreezeRow, LevelBar, MasteryList, MonthCard, STREAK_COLOR } from '@/components/retention';
import { DayGrid, Segmented, TrendChart } from '@/components/tracking';
import type { DayState } from '@/components/tracking';
import { GameIcon } from '@/components/GameIcon';
import { Card, cardContentWidth, Eyebrow, IconTile, Label, Reveal, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { factorOf, isCountry } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { useMarkVisit, useRetention } from '@/retention/useRetention';
import { chapterColors, colors, jobs, space, withAlpha } from '@/theme';
import { Years } from '@/years';
import { PlusNudge } from '@/plus/components';
import { FREE_TREND_DAYS } from '@/plus/features';
import { usePlus } from '@/plus/usePlus';
import { addDays, meetsTarget, parseDay, WINDOW_DAYS } from '@/tracking/habits';
import { dateText, habitName, unitText, valueText } from '@/tracking/format';
import { useTracking, useTrackedEstimate } from '@/tracking/TrackingProvider';
import { useUnits } from '@/units/UnitsProvider';

type Period = 'week' | 'month';

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function ProgressRoute() {
  return (
    <Gate feature="trends">
      <Progress />
    </Gate>
  );
}

function Progress() {
  const { answers } = useQuiz();
  const { units } = useUnits();
  const { today, checkIns, snapshots, habits, tracked } = useTracking();
  useTrackedEstimate();
  useMarkVisit('progress');
  const retention = useRetention();
  const { width } = useWindowDimensions();
  const [period, setPeriod] = useState<Period>('week');
  const [pickedGain, setPickedGain] = useState<number | null>(null);
  const [pickedLe, setPickedLe] = useState<number | null>(null);
  const span = period === 'week' ? 7 : WINDOW_DAYS;
  const days = useMemo(() => Array.from({ length: span }, (_, i) => addDays(today, i - span + 1)), [span, today]);
  const { isPlus } = usePlus();
  // Free users see the last FREE_TREND_DAYS of the trend; Plus sees all of it.
  const freeFrom = addDays(today, -(FREE_TREND_DAYS - 1));
  const from = isPlus || (days[0] as string) > freeFrom ? (days[0] as string) : freeFrom;
  const points = snapshots.filter((s) => s.day >= from);
  const loggedDays = new Set(checkIns.map((c) => c.day)).size;

  if (!isCountry(answers.country) || !tracked) {
    return (
      <MissingAnswers />
    );
  }
  const country = answers.country;
  const chartWidth = cardContentWidth(width);
  const streak = retention?.state.streak ?? 0;
  const best = retention?.state.best ?? 0;
  const byKey = new Map(checkIns.map((c) => [`${c.day}:${c.habit}`, c.value]));
  const letters = t('quiz.days.letters').split(' ');
  // Week rows start on Monday, so the letters line up in the month view.
  const lead = period === 'month' ? (parseDay(days[0] as string).getDay() + 6) % 7 : 0;
  const weekLabels = period === 'week' ? days.map((d) => letters[(parseDay(d).getDay() + 6) % 7] as string) : letters;
  const pickedPoint = (i: number | null) => (i === null ? undefined : points[i]);
  const shownPoint = pickedPoint(pickedGain) ?? pickedPoint(pickedLe);

  return (
    <Screen>
      <BackBar />
      <QuestBanner />
      <Reveal index={0}>
        <View style={{ gap: space(2) }}>
          <Label variant="title">{t('progress.title')}</Label>
          <Segmented
            color={jobs.primary.text}
            value={period}
            onChange={(p) => {
              setPeriod(p);
              setPickedGain(null);
              setPickedLe(null);
            }}
            options={[
              { value: 'week', label: t('progress.week') },
              { value: 'month', label: t('progress.month') },
            ]}
          />
          <PlusNudge text={t('plus.nudges.trends', { count: loggedDays })} source="trends" />
        </View>
      </Reveal>

      <Reveal index={1}>
        <View style={styles.twoUp}>
          <Card style={styles.stat}>
            <GameIcon name="flame" size={36} muted={streak === 0} />
            <Label variant="display" color={streak > 0 ? STREAK_COLOR : colors.text}>
              {num(streak)}
            </Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('progress.streakNow')}
            </Label>
          </Card>
          <Card style={styles.stat}>
            <GameIcon name="star" size={36} muted={best === 0} />
            <Label variant="display" color={best > 0 ? jobs.points.text : colors.text}>
              {num(best)}
            </Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('progress.streakBest')}
            </Label>
          </Card>
        </View>
      </Reveal>

      {retention ? (
        <Reveal index={2}>
          <Card>
            <LevelBar state={retention.state} />
            <View style={styles.rule} />
            <MonthCard state={retention.state} />
            <View style={styles.rule} />
            <FreezeRow freezes={retention.state.freezes} max={retention.state.maxFreezes} />
            <View style={styles.freezes}>
              {Array.from({ length: 2 }, (_, i) => (
                <View key={i} style={[styles.freezeCell, i < retention.state.freezes && { backgroundColor: jobs.freeze.tint, borderColor: jobs.freeze.fill }]}>
                  <GameIcon name="freeze" size={28} muted={i >= retention.state.freezes} />
                </View>
              ))}
            </View>
          </Card>
        </Reveal>
      ) : null}

      {retention ? (
        <Reveal index={2}>
          <Card>
            <Label variant="headline" style={styles.cardTitle}>{t('retention.mastery.title')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('retention.mastery.help')}
            </Label>
            <MasteryList mastery={retention.state.mastery} habits={habits} />
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={2}>
        <Card>
          <View style={styles.head}>
            <Label variant="headline" style={styles.cardTitle}>
              {t('progress.gainTitle')}
            </Label>
            <SourcesButton focus="tracking" />
          </View>
          {points.length > 0 ? (
            <TrendChart
              points={points.map((p) => ({ key: p.day, ...p.gain }))}
              color={chapterColors.you}
              width={chartWidth}
              picked={pickedGain}
              zero
              onPick={(i) => {
                setPickedGain(i);
                setPickedLe(null);
              }}
            />
          ) : null}
          <Label variant="caption" color={colors.textSecondary}>
            {points.length <= 1 ? t('progress.onePoint') : t('progress.tapPoint')}
          </Label>
        </Card>
      </Reveal>

      <Reveal index={3}>
        <Card>
          <View style={styles.head}>
            <Label variant="headline" style={styles.cardTitle}>
              {t('progress.estimateTitle')}
            </Label>
            <SourcesButton focus="tracking" />
          </View>
          {points.length > 0 ? (
            <TrendChart
              points={points.map((p) => ({ key: p.day, ...p.lifeExpectancy }))}
              color={chapterColors.sleep}
              width={chartWidth}
              picked={pickedLe}
              onPick={(i) => {
                setPickedLe(i);
                setPickedGain(null);
              }}
            />
          ) : null}
        </Card>
      </Reveal>

      {shownPoint ? (
        <Reveal index={0}>
          <Card style={{ borderColor: chapterColors.you }}>
            <Label variant="headline">{t('progress.pointTitle', { date: dateText(shownPoint.day) })}</Label>
            <Years value={shownPoint.gain} source="progress" headline={t('years.headline.earned')} label={t('progress.pointGain')} showRange />
            <Label variant="body" color={chapterColors.sleep}>
              {t('progress.pointEstimate', { value: num(shownPoint.lifeExpectancy.p50, 1) })}
            </Label>
            {shownPoint.basis.map((b) => {
              const h = habits.find((x) => x.id === b.habit);
              const avg = h && b.mean !== null ? `${valueText(h, b.mean, units)} ${unitText(h, units)}` : '';
              return (
                <Label key={b.habit} variant="caption" color={b.counts ? colors.text : colors.textSecondary}>
                  {b.counts
                    ? t('progress.basisCounts', { habit: habitName(b.habit), days: b.days, value: avg })
                    : t('progress.basisQuiz', { habit: habitName(b.habit), days: b.days })}
                </Label>
              );
            })}
          </Card>
        </Reveal>
      ) : null}

      {habits.map((h, i) => {
        const color = chapterColors[h.chapter];
        const factor = factorOf(country, h.factor);
        const status = tracked.status.find((s) => s.habit === h.id);
        const cells = days.map((day) => {
          const v = byKey.get(`${day}:${h.id}`);
          const state: DayState = day > today ? 'future' : v === undefined ? 'none' : meetsTarget(h.id, v, factor, answers) ? 'met' : 'logged';
          const label = v === undefined ? `${dateText(day)}: ${t('progress.notLogged')}` : `${dateText(day)}: ${valueText(h, v, units)} ${unitText(h, units)}`;
          return { day, state, label };
        });
        const logged = cells.filter((c) => c.state === 'met' || c.state === 'logged').length;
        const met = cells.filter((c) => c.state === 'met').length;
        const padded = [...Array.from({ length: lead }, (_, k) => ({ day: `pad-${k}`, state: 'future' as DayState, label: '' })), ...cells];
        return (
          <Reveal key={h.id} index={4 + i}>
            <Card>
              <View style={styles.head}>
                <IconTile name="today" color={color} size={36} />
                <Label variant="headline" style={{ flex: 1 }}>
                  {habitName(h.id)}
                </Label>
                {status?.counts ? <Eyebrow label={t('home.counts')} color={color} /> : null}
              </View>
              <DayGrid days={padded} color={color} labels={weekLabels} onPress={(day) => !day.startsWith('pad') && router.push({ pathname: '/checkin', params: { date: day } } as Href)} />
              <Label variant="caption" color={colors.textSecondary}>
                {h.daily ? t('progress.onTarget', { met, total: logged }) : h.id === 'fitness' ? t('progress.readings', { count: logged }) : t('progress.weighIns', { count: logged })}
              </Label>
              {status && status.mean !== null ? (
                <Label variant="caption" color={color}>
                  {t('progress.average', { value: `${valueText(h, status.mean, units)} ${unitText(h, units)}`, days: status.days })}
                </Label>
              ) : null}
            </Card>
          </Reveal>
        );
      })}

      <Reveal index={4 + habits.length}>
        <View style={styles.legend}>
          {(
            [
              ['met', 'progress.legendMet'],
              ['logged', 'progress.legendLogged'],
              ['none', 'progress.legendNone'],
            ] as const
          ).map(([state, key]) => (
            <View key={state} style={styles.legendItem}>
              <View
                style={[
                  styles.legendCell,
                  state === 'met' && { backgroundColor: chapterColors.mind },
                  state === 'logged' && { backgroundColor: withAlpha(chapterColors.mind, 0.3) },
                  state === 'none' && { backgroundColor: colors.surface2 },
                ]}
              />
              <Label variant="micro" color={colors.textSecondary}>
                {t(key)}
              </Label>
            </View>
          ))}
        </View>
        <Label variant="caption" color={colors.textSecondary}>
          {t('progress.tapDay')}
        </Label>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  cardTitle: { flex: 1, fontSize: 21, lineHeight: 27 },
  twoUp: { flexDirection: 'row', gap: space(2) },
  rule: { height: 2, borderRadius: 1, backgroundColor: colors.surface2 },
  freezes: { flexDirection: 'row', gap: space(1) },
  freezeCell: { width: 52, height: 52, borderRadius: 16, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, gap: space(0.5) },
  legend: { flexDirection: 'row', gap: space(2), flexWrap: 'wrap', marginBottom: space(1) },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space(0.75) },
  legendCell: { width: 16, height: 16, borderRadius: 8 },
});
