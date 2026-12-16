/**
 * Progress: years gained and the estimate over time, the streak, and each
 * habit's days on target in week and month views. Every point opens the
 * check-ins behind it; every day opens that day's check-ins.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SourcesButton } from '@/components/ChartCard';
import { Icon } from '@/components/icons';
import { BadgeTile, FREEZE_COLOR, FreezeRow, LeagueCard, LevelBar, MasteryList, MonthCard, STREAK_COLOR } from '@/components/retention';
import { DayGrid, Segmented, signed, TrendChart } from '@/components/tracking';
import type { DayState } from '@/components/tracking';
import { Card, Eyebrow, Label, Reveal, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { factorOf, isCountry } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { useMarkVisit, useRetention } from '@/retention/useRetention';
import { chapterColors, colors, space, withAlpha } from '@/theme';
import { addDays, meetsTarget, parseDay, WINDOW_DAYS } from '@/tracking/habits';
import { dateText, habitName, unitText, valueText } from '@/tracking/format';
import { useTracking, useTrackedEstimate } from '@/tracking/TrackingProvider';
import { useUnits } from '@/units/UnitsProvider';

type Period = 'week' | 'month';

export default function Progress() {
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
  const points = snapshots.filter((s) => s.day >= (days[0] as string));

  if (!isCountry(answers.country) || !tracked) {
    return (
      <Screen tabs>
        <Label variant="body">{t('results.missing')}</Label>
      </Screen>
    );
  }
  const country = answers.country;
  const chartWidth = width - space(10);
  const streak = retention?.state.streak ?? 0;
  const best = retention?.state.best ?? 0;
  // The closest milestones to their next tier, as a preview of the full list.
  const closest = retention
    ? [...retention.badges]
        .filter((b) => b.next !== null)
        .sort((a, b) => (b.value - (b.def.tiers[b.tier - 1] ?? 0)) / ((b.next as number) - (b.def.tiers[b.tier - 1] ?? 0)) - (a.value - (a.def.tiers[a.tier - 1] ?? 0)) / ((a.next as number) - (a.def.tiers[a.tier - 1] ?? 0)))
        .slice(0, 2)
    : [];
  const byKey = new Map(checkIns.map((c) => [`${c.day}:${c.habit}`, c.value]));
  const letters = t('quiz.days.letters').split(' ');
  // Week rows start on Monday, so the letters line up in the month view.
  const lead = period === 'month' ? (parseDay(days[0] as string).getDay() + 6) % 7 : 0;
  const weekLabels = period === 'week' ? days.map((d) => letters[(parseDay(d).getDay() + 6) % 7] as string) : letters;
  const pickedPoint = (i: number | null) => (i === null ? undefined : points[i]);
  const shownPoint = pickedPoint(pickedGain) ?? pickedPoint(pickedLe);

  return (
    <Screen tabs chapter="mind" corner="fitness">
      <Reveal index={0}>
        <View style={{ gap: space(2) }}>
          <Label variant="title">{t('progress.title')}</Label>
          <Segmented
            color={chapterColors.mind}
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
        </View>
      </Reveal>

      <Reveal index={1}>
        <View style={styles.twoUp}>
          <Card style={styles.stat}>
            <Icon name="flame" color={streak > 0 ? STREAK_COLOR : colors.textTertiary} size={24} stroke={1.8} />
            <Label variant="display" color={streak > 0 ? STREAK_COLOR : colors.text}>
              {num(streak)}
            </Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('progress.streakNow')}
            </Label>
          </Card>
          <Card style={styles.stat}>
            <Icon name="check" color={chapterColors.mind} size={24} />
            <Label variant="display">{num(best)}</Label>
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
            <FreezeRow freezes={retention.state.freezes} />
            <View style={styles.freezes}>
              {Array.from({ length: 2 }, (_, i) => (
                <View key={i} style={[styles.freezeCell, i < retention.state.freezes && { backgroundColor: withAlpha(FREEZE_COLOR, 0.18), borderColor: FREEZE_COLOR }]}>
                  <Icon name="freeze" color={i < retention.state.freezes ? FREEZE_COLOR : colors.textTertiary} size={18} stroke={1.8} />
                </View>
              ))}
            </View>
          </Card>
        </Reveal>
      ) : null}

      {retention ? (
        <Reveal index={2}>
          <LeagueCard state={retention.state} today={today} />
        </Reveal>
      ) : null}

      {retention ? (
        <Reveal index={2}>
          <Card>
            <Label variant="title">{t('retention.mastery.title')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('retention.mastery.help')}
            </Label>
            <MasteryList mastery={retention.state.mastery} habits={habits} />
          </Card>
        </Reveal>
      ) : null}

      {retention ? (
        <Reveal index={2}>
          <View style={{ gap: space(1.5) }}>
            <View style={styles.head}>
              <Label variant="title" style={{ flex: 1 }}>
                {t('retention.milestonesTitle')}
              </Label>
              <Pressable accessibilityRole="button" onPress={() => router.push('/milestones' as Href)} hitSlop={8} style={styles.head}>
                <Label variant="caption" color={colors.textSecondary}>
                  {t('retention.milestonesAll')}
                </Label>
                <Icon name="chevron" color={colors.textTertiary} size={16} />
              </Pressable>
            </View>
            <View style={styles.twoUp}>
              {closest.map((b) => (
                <View key={b.def.id} style={{ flex: 1 }}>
                  <BadgeTile badge={b} />
                </View>
              ))}
            </View>
          </View>
        </Reveal>
      ) : null}

      <Reveal index={2}>
        <Card>
          <View style={styles.head}>
            <Label variant="title" style={{ flex: 1 }}>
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
            <Label variant="title" style={{ flex: 1 }}>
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
            <Label variant="body" color={chapterColors.you}>
              {t('progress.pointGain', { value: signed(shownPoint.gain.p50), low: signed(shownPoint.gain.p10), high: signed(shownPoint.gain.p90) })}
            </Label>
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
                <View style={[styles.dot, { backgroundColor: color }]} />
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
  dot: { width: 8, height: 8, borderRadius: 1 },
  twoUp: { flexDirection: 'row', gap: space(2) },
  rule: { height: 1, backgroundColor: colors.hairline },
  freezes: { flexDirection: 'row', gap: space(1) },
  freezeCell: { width: 44, height: 44, borderWidth: 1.5, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, gap: space(0.5) },
  legend: { flexDirection: 'row', gap: space(2), flexWrap: 'wrap', marginBottom: space(1) },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space(0.75) },
  legendCell: { width: 14, height: 14, borderRadius: 2 },
});
