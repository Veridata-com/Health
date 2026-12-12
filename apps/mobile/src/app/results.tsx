/**
 * Results home. Every number opens the source sheet at the part it comes
 * from, and every chart has its Sources button top right.
 */
import type { LeverResult } from '@vitalic/engine';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AgeAtDeathChart, CompareBar, SurvivalChart } from '@/components/charts';
import { ChartCard } from '@/components/ChartCard';
import { factorColor, Legend, pct, Sourced } from '@/components/parts';
import { useCountUp } from '@/components/CountUp';
import { Button, Card, Label, Screen, TextLink } from '@/components/ui';
import { causeText } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { averageFor, isCountry, nationalAtAge, resultsFor } from '@/model/run';
import { hasCore } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { chapterColors, colors, space } from '@/theme';

function LeverRow({ lever, color }: { lever: LeverResult; color: string }) {
  const name = t(`factors.${lever.factor}.lever` as StringKey);
  const gain = t('results.gain', { p50: num(lever.yearsGained.p50, 1), p10: num(lever.yearsGained.p10, 1), p90: num(lever.yearsGained.p90, 1) });
  return (
    <Sourced focus={lever.factor} label={`${name}. ${gain}`} onPress={() => router.push({ pathname: '/lever/[id]', params: { id: lever.factor } } as Href)}>
      <View style={[styles.leverMark, { backgroundColor: color }]} />
      <View style={{ flex: 1, gap: space(0.5) }}>
        <Label variant="headline">{name}</Label>
        <Label variant="body" color={color}>
          {gain}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {t('results.grade', { grade: lever.grade })}
        </Label>
      </View>
    </Sourced>
  );
}

export default function Results() {
  const { answers, loaded } = useQuiz();
  const { width } = useWindowDimensions();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const ready = estimate && hasCore(answers) && isCountry(answers.country) && typeof answers.age === 'number';
  const average = useMemo(
    () => (ready ? averageFor(answers.country as never, answers.sex === 'female' ? 'female' : 'male', answers.age as number) : null),
    [ready, answers.country, answers.sex, answers.age],
  );
  const hero = useCountUp(estimate?.result.lifeExpectancy.p50 ?? 0);
  useEffect(() => {
    if (estimate) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [estimate]);

  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.base }} />;
  if (!ready || !estimate || !average || !isCountry(answers.country) || typeof answers.age !== 'number') {
    return (
      <Screen footer={<Button label={t('results.toQuiz')} onPress={() => router.replace('/quiz')} />}>
        <Label variant="body">{t('results.missing')}</Label>
      </Screen>
    );
  }

  const { result, levers } = estimate;
  const country = answers.country;
  const sex = answers.sex === 'female' ? 'female' : 'male';
  const age = answers.age;
  const le = result.lifeExpectancy;
  const national = nationalAtAge(country, sex, age);
  const diff = le.p50 - national;
  const averageShare = new Map(average.causes.map((c) => [c.cause, c.share.p50]));
  const causes = [...result.causes].filter((c) => c.share.p50 >= 0.0005 || (averageShare.get(c.cause) ?? 0) >= 0.0005).sort((a, b) => b.share.p50 - a.share.p50);
  const causeMax = Math.max(...causes.map((c) => Math.max(c.share.p90, averageShare.get(c.cause) ?? 0)));
  const accent = chapterColors.you;
  const chartWidth = width - space(10);
  const countryName = t(`countries.${country}` as StringKey);
  const range = t('results.range', { low: num(le.p10, 1), high: num(le.p90, 1) });
  const nationalText = t('results.national', { country: countryName, age, value: num(national, 1) });

  return (
    <Screen>
      <Sourced focus="method" label={`${t('results.label')} ${t('results.hero', { value: num(le.p50) })}. ${range}`}>
        <View style={{ gap: space(1) }}>
          <Label variant="body" color={colors.textSecondary}>
            {t('results.label')}
          </Label>
          <Label variant="hero" color={accent}>
            {t('results.hero', { value: num(hero) })}
          </Label>
          <Label variant="headline">{range}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('results.rangeHelp')}
          </Label>
        </View>
      </Sourced>

      <Card>
        <Sourced focus="lifeTable" label={nationalText}>
          <View style={{ gap: space(0.5) }}>
            <Label variant="body">{nationalText}</Label>
            <Label variant="headline" color={accent}>
              {t('results.diff', { sign: diff >= 0 ? '+' : '−', value: num(Math.abs(diff), 1) })}
            </Label>
          </View>
        </Sourced>
      </Card>

      <ChartCard title={t('results.survivalTitle')} focus="method">
        <Legend color={accent} />
        <SurvivalChart you={result.survival} average={average.survival} color={accent} width={chartWidth} />
      </ChartCard>

      <ChartCard title={t('results.ageAtDeathTitle')} focus="method">
        <AgeAtDeathChart result={result} color={accent} width={chartWidth} />
      </ChartCard>

      <ChartCard title={t('results.leversTitle')} focus={levers.ranked[0]?.factor ?? 'method'}>
        {levers.ranked.length === 0 && levers.unranked.length === 0 ? <Label variant="body">{t('results.noLevers')}</Label> : null}
        {levers.ranked.map((l) => (
          <LeverRow key={l.factor} lever={l} color={factorColor(country, l.factor)} />
        ))}
        {levers.unranked.length > 0 ? (
          <Label variant="caption" color={colors.textSecondary}>
            {t('results.unranked')}
          </Label>
        ) : null}
        {levers.unranked.map((l) => (
          <LeverRow key={l.factor} lever={l} color={colors.textSecondary} />
        ))}
      </ChartCard>

      <ChartCard title={t('results.causesTitle')} focus="causes">
        <Legend color={accent} tick />
        {causes.map((c) => {
          const avg = averageShare.get(c.cause) ?? 0;
          const text = t('results.share', { p50: pct(c.share.p50), p10: pct(c.share.p10), p90: pct(c.share.p90) });
          const avgText = t('results.averageShare', { value: pct(avg) });
          return (
            <Sourced key={c.cause} focus={`cause:${c.cause}`} label={`${causeText(c.cause)}. ${text}. ${avgText}`}>
              <View style={{ flex: 1, gap: space(0.5) }}>
                <View style={styles.causeHead}>
                  <Label variant="body" style={{ flex: 1 }}>
                    {causeText(c.cause)}
                  </Label>
                  <Label variant="caption" color={colors.textSecondary}>
                    {text}
                  </Label>
                </View>
                <CompareBar you={c.share} average={avg} max={causeMax} color={accent} />
                <Label variant="micro" color={colors.textTertiary}>
                  {avgText}
                </Label>
              </View>
            </Sourced>
          );
        })}
      </ChartCard>

      <View style={{ gap: space(1) }}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('results.tapHint')}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
        </Label>
      </View>
      <View style={styles.links}>
        <TextLink label={t('share.open')} onPress={() => router.push('/share' as Href)} />
        <TextLink label={t('results.whatIf')} onPress={() => router.push('/what-if' as Href)} />
        <TextLink label={t('results.sources')} onPress={() => router.push('/library' as Href)} />
        <TextLink label={t('results.methodology')} onPress={() => router.push('/methodology' as Href)} />
        <TextLink label={t('results.settings')} onPress={() => router.push('/settings' as Href)} />
        <TextLink label={t('results.change')} onPress={() => router.replace('/quiz')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: { gap: space(2), alignItems: 'flex-start' },
  leverMark: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  causeHead: { flexDirection: 'row', gap: space(1), alignItems: 'baseline' },
});
