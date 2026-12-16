/**
 * The personal plan, part of Plus: the top change and today's targets as
 * quests, ordered by what each is worth for this user. Free users see what
 * it is and the way to Plus.
 */
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { GameIcon } from '@/components/GameIcon';
import { QuestList } from '@/components/retention';
import { Button, Card, GlowCard, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { factorOf, isCountry, resultsFor } from '@/model/run';
import { openPaywall } from '@/plus/paywall';
import { planQuests } from '@/plus/plan';
import { usePlus } from '@/plus/usePlus';
import { useQuiz } from '@/quiz/store';
import { colors, jobs, space } from '@/theme';
import { habit, meetsTarget } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { useWorths, Years } from '@/years';

const GRADIENT = [jobs.plus.fill, jobs.plus.to ?? jobs.plus.fill] as const;

export default function PlanPage() {
  const { isPlus } = usePlus();
  const { answers } = useQuiz();
  const { habits, checkIns, today } = useTracking();
  const { worths } = useWorths();
  const top = useMemo(() => resultsFor(answers)?.levers.ranked[0] ?? null, [answers]);
  const country = isCountry(answers.country) ? answers.country : null;
  const quests = useMemo(() => {
    if (!country) return [];
    const daily = habits.filter((h) => h.daily).map((h) => h.id);
    const met = new Set(checkIns.filter((c) => c.day === today && meetsTarget(c.habit, c.value, factorOf(country, habit(c.habit).factor), answers)).map((c) => c.habit));
    return planQuests(daily, worths, met, top?.factor ?? null);
  }, [country, habits, checkIns, today, answers, worths, top]);

  return (
    <Screen>
      <BackBar fallback="/plus" />
      <View style={styles.head}>
        <GameIcon name="star" size={40} />
        <Label variant="title" color={jobs.plus.text}>
          {t('plus.plan.title')}
        </Label>
      </View>
      <Label variant="body" color={colors.textSecondary}>
        {isPlus ? t('plus.plan.body') : t('plus.plan.locked')}
      </Label>
      {!isPlus ? (
        <Button label={t('plus.tab.cta')} gradient={GRADIENT} onPress={() => openPaywall({ source: 'plan', headline: t('plus.plan.locked') })} />
      ) : !country ? (
        <Label variant="body">{t('plus.plan.empty')}</Label>
      ) : (
        <>
          {top ? (
            <GlowCard gradient={GRADIENT}>
              <Label variant="micro" color={jobs.plus.text}>
                {t('plus.plan.top').toLocaleUpperCase()}
              </Label>
              <Label variant="headline">{t(`factors.${top.factor}.lever` as StringKey)}</Label>
              <Years value={top.yearsGained} source="plan" headline={t('years.headline.lever')} showRange />
            </GlowCard>
          ) : null}
          <Card>
            <Label variant="headline">{t('plus.plan.today')}</Label>
            <QuestList quests={quests} habits={habits} topLever={top?.factor ?? null} compact />
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
});
