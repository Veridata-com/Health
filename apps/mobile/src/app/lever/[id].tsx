/**
 * Lever detail: the change, the years it adds with their range, the causes it
 * moves, and the survival curve before and after.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { CompareBar, SurvivalChart } from '@/components/charts';
import { ChartCard } from '@/components/ChartCard';
import { useCountUp } from '@/components/CountUp';
import { factorColor, Legend, pct, Sourced } from '@/components/parts';
import { Button, GlowCard, Label, Reveal, Screen } from '@/components/ui';
import { causeText, isModelFactor, levelText } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { averageFor, factorOf, isCountry, resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { chapterGradient, colors, space } from '@/theme';
import type { ChapterId } from '@/theme';
import { useMarkVisit } from '@/retention/useRetention';
import { usePlus } from '@/plus/usePlus';
import { Years } from '@/years';

export default function LeverDetail() {
  useMarkVisit('lever');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { answers, loaded } = useQuiz();
  const { width } = useWindowDimensions();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const lever = estimate ? [...estimate.levers.ranked, ...estimate.levers.unranked].find((l) => l.factor === id) : undefined;
  const gain = useCountUp(lever?.yearsGained.p50 ?? 0);
  const { isPlus } = usePlus();

  if (!estimate || !lever || !isCountry(answers.country) || typeof answers.age !== 'number' || !isModelFactor(lever.factor)) {
    return (
      <Screen footer={<Button label={t('common.back')} onPress={() => router.back()} />}>
        <Label variant="body">{t('results.missing')}</Label>
      </Screen>
    );
  }

  const average = averageFor(answers.country, answers.sex === 'female' ? 'female' : 'male', answers.age);
  const color = factorColor(answers.country, lever.factor);
  const chapter = (factorOf(answers.country, lever.factor)?.chapter ?? 'you') as ChapterId;
  const name = t(`factors.${lever.factor}.lever` as StringKey);
  const gainText = t('results.gain', { p50: num(lever.yearsGained.p50, 1), p10: num(lever.yearsGained.p10, 1), p90: num(lever.yearsGained.p90, 1) });
  const changes = lever.causeChanges.filter((c) => Math.abs(c.after - c.before) >= 0.001);
  const max = Math.max(...changes.map((c) => Math.max(c.before, c.after)), 0.01);

  return (
    <Screen chapter={chapter} footer={<Button label={t('common.back')} onPress={() => router.back()} />}>
      <Reveal index={0}>
      <Label variant="caption" color={color}>
        {t(`factors.${lever.factor}.name` as StringKey)}
      </Label>
      <Label variant="title">{name}</Label>
      </Reveal>
      <Reveal index={1}>
      <GlowCard gradient={chapterGradient(chapter)}>
      <Years value={{ ...lever.yearsGained, p50: gain }} source="lever" headline={t('years.headline.lever')} size="hero" hint />
      <Sourced focus={lever.factor} label={isPlus ? gainText : t('years.hiddenLabel')}>
        <View style={{ gap: space(0.5) }}>
          {isPlus ? <Label variant="headline">{gainText}</Label> : null}
          <Label variant="caption" color={colors.textSecondary}>
            {lever.factor === 'smoking' && lever.fromLevel === 'current'
              ? t('lever.stopSmoking')
              : t('lever.nowTarget', { from: levelText(lever.factor, lever.fromLevel), to: levelText(lever.factor, lever.toLevel) })}
          </Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('results.grade', { grade: lever.grade })}
          </Label>
        </View>
      </Sourced>
      </GlowCard>
      </Reveal>

      <Reveal index={2}>
      <ChartCard title={t('lever.curveTitle')} focus={lever.factor}>
        <Legend color={color} after />
        <SurvivalChart you={estimate.result.survival} after={lever.after.survival} average={average.survival} color={color} width={width - space(10)} />
      </ChartCard>
      </Reveal>

      <Reveal index={3}>
      <ChartCard title={t('lever.causesTitle')} focus={lever.factor}>
        {changes.length === 0 ? <Label variant="body">{t('lever.noCauses')}</Label> : null}
        {changes.map((c) => {
          const text = t('lever.causeChange', { before: pct(c.before), after: pct(c.after) });
          return (
            <Sourced key={c.cause} focus={lever.factor} label={`${causeText(c.cause)}. ${text}`}>
              <View style={{ flex: 1, gap: space(0.5) }}>
                <Label variant="body">{causeText(c.cause)}</Label>
                <Label variant="caption" color={colors.textSecondary}>
                  {text}
                </Label>
                <CompareBar you={{ p10: c.after, p50: c.after, p90: c.after }} average={c.before} max={max} color={color} />
              </View>
            </Sourced>
          );
        })}
      </ChartCard>
      </Reveal>

      <Label variant="caption" color={colors.textSecondary}>
        {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
      </Label>
    </Screen>
  );
}
