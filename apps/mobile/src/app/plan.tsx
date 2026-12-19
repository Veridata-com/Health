/**
 * Your plan: a 12-week program on the rank ladders. At the top, what the
 * whole plan is worth and the years your habits already give you. Then the
 * three phases, this week's focus with its goal and progress, the habits
 * you hold, last week's review and today's quests.
 *
 * Week 1 is free for everyone. From week 2 the program is part of Plus.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { GameIcon } from '@/components/GameIcon';
import { challengeText, MARKER_COLOR, markerName, RankBadge, rankName } from '@/components/ranks';
import { QuestList } from '@/components/retention';
import { Button, Card, GlowCard, Label, Meter, Reveal, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { factorOf, isCountry } from '@/model/run';
import { openPaywall } from '@/plus/paywall';
import { planQuests } from '@/plus/plan';
import { FREE_WEEKS, phases, PROGRAM_WEEKS } from '@/plus/program';
import { usePlan, usePlanWorth } from '@/plus/usePlan';
import { usePlus } from '@/plus/usePlus';
import { useQuiz } from '@/quiz/store';
import { MARKER_DEFS } from '@/ranks/engine';
import type { MarkerId } from '@/ranks/engine';
import { colors, jobs, radius, space, withAlpha } from '@/theme';
import { habit, meetsTarget } from '@/tracking/habits';
import type { HabitId } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { useWorths, Years } from '@/years';

const GRADIENT = [jobs.plus.fill, jobs.plus.fill] as const;

export default function PlanPage() {
  const { isPlus } = usePlus();
  const { answers } = useQuiz();
  const { habits, checkIns, today } = useTracking();
  const { worths } = useWorths();
  const plan = usePlan();
  const worth = usePlanWorth();
  const country = isCountry(answers.country) ? answers.country : null;
  const week = plan.week;
  const locked = !isPlus && week !== null && week.week >= FREE_WEEKS;
  const done = week !== null && week.week >= PROGRAM_WEEKS;

  const quests = useMemo(() => {
    if (!country || !week) return [];
    const habitOf = (m: MarkerId | null) => (m ? MARKER_DEFS[m].habit : undefined);
    const focus = [habitOf(week.climbing), ...week.holding.map(habitOf)].filter((h): h is HabitId => !!h);
    const daily = habits.filter((h) => h.daily).map((h) => h.id);
    const order = [...focus.filter((h) => daily.includes(h)), ...daily.filter((h) => !focus.includes(h))];
    const met = new Set(checkIns.filter((c) => c.day === today && meetsTarget(c.habit, c.value, factorOf(country, habit(c.habit).factor), answers)).map((c) => c.habit));
    return planQuests(order, worths, met, null).sort((a, b) => order.indexOf(a.habit as HabitId) - order.indexOf(b.habit as HabitId));
  }, [country, week, habits, checkIns, today, answers, worths]);

  if (!country) {
    return (
      <Screen>
        <BackBar fallback="/plus" />
        <Label variant="body">{t('plus.plan.empty')}</Label>
      </Screen>
    );
  }

  return (
    <Screen>
      <BackBar fallback="/plus" />
      <View style={styles.head}>
        <GameIcon name="star" size={40} />
        <View style={{ flex: 1 }}>
          <Label variant="title" color={jobs.plus.text}>
            {t('plus.plan.title')}
          </Label>
          {week ? (
            <Label variant="caption" color={colors.textSecondary} style={{ fontWeight: '800' }}>
              {done ? t('plus.plan.finished') : t('plus.plan.weekOf', { week: num(week.week + 1), total: num(PROGRAM_WEEKS) })}
            </Label>
          ) : null}
        </View>
      </View>

      <Reveal index={0}>
        <GlowCard gradient={GRADIENT}>
          <Label variant="micro" color={jobs.plus.text}>
            {t('plus.plan.worthEyebrow').toLocaleUpperCase()}
          </Label>
          {worth.ready && worth.total ? (
            <Years value={worth.total} source="plan" headline={t('plus.plan.worthHeadline')} size="hero" showRange />
          ) : (
            <Label variant="body" color={colors.textSecondary}>
              {worth.ready ? t('plus.plan.worthNone') : t('plus.plan.working')}
            </Label>
          )}
          <Label variant="caption" color={colors.textSecondary}>
            {t('plus.plan.worthBody')}
          </Label>
          {worth.ahead !== null ? (
            <View style={styles.ahead}>
              <GameIcon name="shield" size={28} />
              <Label variant="body" style={{ flex: 1 }}>
                {t('plus.plan.ahead')}
              </Label>
              <Years value={{ p10: worth.ahead, p50: worth.ahead, p90: worth.ahead }} source="plan" headline={t('plus.plan.aheadHeadline')} />
            </View>
          ) : null}
        </GlowCard>
      </Reveal>

      {plan.program ? (
        <Reveal index={1}>
          <View style={styles.phases}>
            {phases(plan.program.order).map((m, p) => {
              const here = week?.phase === p && !done;
              const color = m ? MARKER_COLOR[m] : colors.textTertiary;
              return (
                <View key={p} style={[styles.phase, { borderColor: here ? color : colors.hairline, backgroundColor: here ? withAlpha(color, 0.1) : colors.base }]}>
                  <Label variant="micro" color={colors.textSecondary}>
                    {t('plus.plan.weeks', { from: num(p * 4 + 1), to: num(p * 4 + 4) })}
                  </Label>
                  <Label variant="body" color={m ? colors.text : colors.textTertiary} style={{ fontWeight: '800' }}>
                    {m ? markerName(m) : t('plus.plan.holdAll')}
                  </Label>
                </View>
              );
            })}
          </View>
        </Reveal>
      ) : null}

      {locked ? (
        <Reveal index={2}>
          <Card style={{ gap: space(1.5), borderColor: jobs.plus.fill }}>
            <Label variant="headline" color={jobs.plus.text}>
              {t('plus.plan.lockedTitle', { week: num((week?.week ?? 1) + 1) })}
            </Label>
            <Label variant="body" color={colors.textSecondary}>
              {t('plus.plan.lockedBody')}
            </Label>
            <Button label={t('plus.tab.cta')} gradient={GRADIENT} onPress={() => openPaywall({ source: 'plan', headline: t('plus.plan.lockedHeadline') })} />
          </Card>
        </Reveal>
      ) : week && plan.rank && week.climbing && !done ? (
        <>
          <Reveal index={2}>
            <Card
              style={{ gap: space(1.25), borderColor: withAlpha(MARKER_COLOR[week.climbing], 0.5) }}
              onPress={() => router.push({ pathname: '/rank/[id]', params: { id: week.climbing } } as unknown as Href)}
            >
              <View style={styles.row}>
                <RankBadge rank={plan.rank.rank} size={48} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Label variant="micro" color={MARKER_COLOR[week.climbing]}>
                    {t('plus.plan.thisWeek').toLocaleUpperCase()}
                  </Label>
                  <Label variant="headline">{markerName(week.climbing)}</Label>
                  <Label variant="caption" color={colors.textSecondary}>
                    {plan.rank.next ? t('plus.plan.toward', { rank: rankName(plan.rank.rank + 1) }) : rankName(plan.rank.rank)}
                  </Label>
                </View>
              </View>
              <Label variant="body">{challengeText(week.climbing, plan.rank, answers) ?? t('plus.plan.holdTop')}</Label>
              {plan.days !== null ? (
                <>
                  <Meter value={Math.min(1, plan.days / plan.goal)} color={MARKER_COLOR[week.climbing]} />
                  <Label variant="caption" color={colors.textSecondary}>
                    {t('plus.plan.daysGoal', { have: num(plan.days), goal: num(plan.goal) })}
                  </Label>
                </>
              ) : (
                <Label variant="caption" color={colors.textSecondary}>
                  {MARKER_DEFS[week.climbing].cadence === 'reading' ? t('plus.plan.readingMarker') : t('plus.plan.weeklyMarker')}
                </Label>
              )}
              {plan.gain ? <Years value={plan.gain} source="plan" headline={t('ranks.headline')} size="inline" pressable={false} label={t('ranks.atNext', { rank: rankName(plan.rank.rank + 1) })} /> : null}
            </Card>
          </Reveal>

          {week.holding.length > 0 ? (
            <Reveal index={3}>
              <Card style={{ gap: space(1) }}>
                <Label variant="headline">{t('plus.plan.holdingTitle')}</Label>
                {week.holding.map((m) => (
                  <Pressable key={m} accessibilityRole="button" onPress={() => router.push({ pathname: '/rank/[id]', params: { id: m } } as unknown as Href)} style={styles.row}>
                    <Label variant="body" style={{ flex: 1 }}>
                      {markerName(m)}
                    </Label>
                    <Label variant="caption" color={colors.textSecondary}>
                      {t('plus.plan.keep')}
                    </Label>
                  </Pressable>
                ))}
              </Card>
            </Reveal>
          ) : null}

          {plan.last ? (
            <Reveal index={4}>
              <Card style={{ gap: space(1) }}>
                <Label variant="headline">{t('plus.plan.reviewTitle')}</Label>
                {plan.last.days !== null ? (
                  <Label variant="body">{plan.last.days >= 5 ? t('plus.plan.reviewGood', { days: num(plan.last.days) }) : t('plus.plan.reviewShort', { days: num(plan.last.days), goal: num(plan.goal) })}</Label>
                ) : null}
                {plan.last.change !== null ? (
                  <View style={styles.row}>
                    <Label variant="body" style={{ flex: 1 }}>
                      {t('plus.plan.reviewChange')}
                    </Label>
                    <Label variant="headline" color={plan.last.change >= 0 ? jobs.primary.text : colors.textSecondary}>
                      {t('plus.plan.reviewYears', { value: `${plan.last.change >= 0 ? '+' : ''}${num(Math.round(plan.last.change * 10) / 10)}` })}
                    </Label>
                  </View>
                ) : null}
              </Card>
            </Reveal>
          ) : null}

          <Reveal index={5}>
            <Card>
              <Label variant="headline">{t('plus.plan.today')}</Label>
              <QuestList quests={quests} habits={habits} topLever={null} compact />
            </Card>
          </Reveal>
        </>
      ) : done ? (
        <Card>
          <Label variant="body">{t('plus.plan.finishedBody')}</Label>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  ahead: { flexDirection: 'row', alignItems: 'center', gap: space(1), paddingTop: space(1) },
  phases: { flexDirection: 'row', gap: space(1) },
  phase: { flex: 1, gap: 2, padding: space(1.25), borderRadius: radius.inner, borderWidth: 2 },
});
