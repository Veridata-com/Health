/**
 * Results home. Every number opens the source sheet at the part it comes
 * from, and every chart has its Sources button top right.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AgeAtDeathChart, CompareBar, SurvivalChart } from '@/components/charts';
import { ChartCard } from '@/components/ChartCard';
import { HeroGauge } from '@/components/HeroGauge';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { factorColor, Legend, pct, Sourced } from '@/components/parts';
import { useCountUp } from '@/components/CountUp';
import { Button, Card, GlowCard, Eyebrow, Label, Reveal, Screen } from '@/components/ui';
import { causeText } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { averageFor, isCountry, nationalAtAge, resultsFor } from '@/model/run';
import { useUsername } from '@/profile/useUsername';
import { hasCore } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { chapterColors, colors, radius, space, withAlpha } from '@/theme';

function Chip({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} color={colors.textSecondary} size={16} />
      <Label variant="caption" color={colors.text}>
        {label}
      </Label>
    </Pressable>
  );
}

export default function Results() {
  const { answers, loaded } = useQuiz();
  const { width } = useWindowDimensions();
  const { name } = useUsername();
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
      <Screen tabs footer={<Button label={t('results.toQuiz')} onPress={() => router.replace('/quiz')} />}>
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
  const causes = [...result.causes].filter((c) => c.share.p50 >= 0.0005 || (averageShare.get(c.cause) ?? 0) >= 0.0005).sort((a, b) => (a.cause === 'other' ? 1 : b.cause === 'other' ? -1 : b.share.p50 - a.share.p50));
  const causeMax = Math.max(...causes.map((c) => Math.max(c.share.p90, averageShare.get(c.cause) ?? 0)));
  const accent = chapterColors.you;
  const chartWidth = width - space(10);
  const countryName = t(`countries.${country}` as StringKey);
  const range = t('results.range', { low: num(le.p10, 1), high: num(le.p90, 1) });
  const nationalText = t('results.national', { country: countryName, age, value: num(national, 1) });

  const top = levers.ranked[0];
  const gaugeSize = Math.min(width - space(10), 320);

  return (
    <Screen tabs chapter="sleep" corner="you">
      {name ? <Label variant="title">{t('results.named', { name })}</Label> : null}
      <Reveal index={0}>
        <GlowCard gradient={[chapterColors.sleep, chapterColors.you]} style={{ alignItems: 'center' }}>
          <Sourced focus="method" label={`${t('results.label')} ${t('results.hero', { value: num(le.p50) })}. ${range}`}>
            <View style={{ alignItems: 'center', gap: space(1), flex: 1 }}>
              <Label variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
                {t('results.label')}
              </Label>
              <HeroGauge age={age} p10={le.p10} p50={le.p50} p90={le.p90} size={gaugeSize}>
                <Label variant="hero" color={accent}>
                  {t('results.hero', { value: num(hero) })}
                </Label>
                <Label variant="caption" color={colors.textSecondary}>
                  {t('results.years')}
                </Label>
              </HeroGauge>
              <Label variant="headline">{range}</Label>
              <Label variant="caption" color={colors.textSecondary} style={{ textAlign: 'center' }}>
                {t('results.rangeHelp')}
              </Label>
            </View>
          </Sourced>
          <Sourced focus="lifeTable" label={nationalText}>
            <View style={{ alignItems: 'center', gap: space(1), flex: 1 }}>
              <Label variant="title" color={diff >= 0 ? chapterColors.movement : chapterColors.money}>
                {t('results.diff', { sign: diff >= 0 ? '+' : '−', value: num(Math.abs(diff), 1) })}
              </Label>
              <Label variant="caption" color={colors.textSecondary}>
                {nationalText}
              </Label>
            </View>
          </Sourced>
        </GlowCard>
      </Reveal>

      <Reveal index={1}>
        <ChartCard title={t('results.survivalTitle')} focus="method">
          <Legend color={accent} />
          <SurvivalChart you={result.survival} average={average.survival} color={accent} width={chartWidth} />
        </ChartCard>
      </Reveal>

      <Reveal index={2}>
        <ChartCard title={t('results.ageAtDeathTitle')} focus="method">
          <AgeAtDeathChart result={result} color={accent} width={chartWidth} />
        </ChartCard>
      </Reveal>

      <Reveal index={3}>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/improve' as Href)}>
          <Card>
            <View style={styles.rowHead}>
              <Label variant="title" style={{ flex: 1 }}>
                {t('results.leversTitle')}
              </Label>
              <Icon name="chevron" color={colors.textTertiary} size={18} />
            </View>
            {top ? (
              <View style={styles.leverRow}>
                <View style={[styles.leverMark, { backgroundColor: factorColor(country, top.factor) }]} />
                <View style={{ flex: 1, gap: space(0.5) }}>
                  <Label variant="headline">{t(`factors.${top.factor}.lever` as StringKey)}</Label>
                  <Label variant="body" color={factorColor(country, top.factor)}>
                    {t('results.gain', { p50: num(top.yearsGained.p50, 1), p10: num(top.yearsGained.p10, 1), p90: num(top.yearsGained.p90, 1) })}
                  </Label>
                </View>
              </View>
            ) : (
              <Label variant="body">{t('results.noLevers')}</Label>
            )}
            <Label variant="caption" color={colors.textSecondary}>
              {t('results.seeAllChanges', { count: levers.ranked.length + levers.unranked.length })}
            </Label>
          </Card>
        </Pressable>
      </Reveal>

      <Reveal index={4}>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/causes' as Href)}>
          <Card>
            <View style={styles.rowHead}>
              <Label variant="title" style={{ flex: 1 }}>
                {t('results.causesTitle')}
              </Label>
              <Icon name="chevron" color={colors.textTertiary} size={18} />
            </View>
            {causes.slice(0, 3).map((c) => {
              const avg = averageShare.get(c.cause) ?? 0;
              return (
                <View key={c.cause} style={{ gap: space(0.5) }}>
                  <View style={styles.causeHead}>
                    <Label variant="body" style={{ flex: 1 }}>
                      {causeText(c.cause)}
                    </Label>
                    <Label variant="caption" color={colors.textSecondary}>
                      {t('results.share', { p50: pct(c.share.p50), p10: pct(c.share.p10), p90: pct(c.share.p90) })}
                    </Label>
                  </View>
                  <CompareBar you={c.share} average={avg} max={causeMax} color={accent} />
                </View>
              );
            })}
            <Label variant="caption" color={colors.textSecondary}>
              {t('results.seeAllCauses', { count: causes.length })}
            </Label>
          </Card>
        </Pressable>
      </Reveal>

      <Reveal index={5}>
        <View style={styles.chips}>
          <Chip icon="improve" label={t('share.open')} onPress={() => router.push('/share' as Href)} />
          <Chip icon="estimate" label={t('results.whatIf')} onPress={() => router.push('/what-if' as Href)} />
          <Chip icon="causes" label={t('results.sources')} onPress={() => router.push('/library' as Href)} />
          <Chip icon="today" label={t('results.methodology')} onPress={() => router.push('/methodology' as Href)} />
          <Chip icon="settings" label={t('results.settings')} onPress={() => router.push('/settings' as Href)} />
          <Chip icon="progress" label={t('results.change')} onPress={() => router.replace('/quiz')} />
        </View>
      </Reveal>

      <View style={{ gap: space(1) }}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('results.tapHint')}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
        </Label>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  leverRow: { flexDirection: 'row', gap: space(1.5) },
  leverMark: { width: 3, alignSelf: 'stretch' },
  causeHead: { flexDirection: 'row', gap: space(1), alignItems: 'baseline' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(0.75),
    paddingHorizontal: space(1.5),
    paddingVertical: space(1),
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: withAlpha(colors.hairline, 0.9),
    backgroundColor: withAlpha(colors.surface1, 0.8),
  },
});
