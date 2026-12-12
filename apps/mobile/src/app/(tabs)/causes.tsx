/**
 * Causes of death: the lifetime chance of each cause for people with these
 * answers, against the average person, and which changes lower it.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { CompareBar } from '@/components/charts';
import { openSources, SourcesButton } from '@/components/ChartCard';
import { Icon } from '@/components/icons';
import { factorColor, Legend, pct } from '@/components/parts';
import { Card, Label, Reveal, Screen } from '@/components/ui';
import { causeText } from '@/data/sources';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { averageFor, isCountry, resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { chapterColors, chapterOrder, colors, radius, space, springs } from '@/theme';

/** The spectrum in sweep order, one color per cause from the most likely down. */
const SPECTRUM = chapterOrder.map((id) => chapterColors[id]);

export default function Causes() {
  const { answers, loaded } = useQuiz();
  const reduce = useReducedMotion();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const ready = estimate && isCountry(answers.country) && typeof answers.age === 'number';
  const average = useMemo(
    () => (ready ? averageFor(answers.country as never, answers.sex === 'female' ? 'female' : 'male', answers.age as number) : null),
    [ready, answers.country, answers.sex, answers.age],
  );
  const [open, setOpen] = useState<string | null>(null);

  if (!ready || !estimate || !average || !isCountry(answers.country)) {
    return (
      <Screen tabs>
        <Label variant="body">{t('results.missing')}</Label>
      </Screen>
    );
  }
  const country = answers.country;
  const averageShare = new Map(average.causes.map((c) => [c.cause, c.share.p50]));
  const causes = [...estimate.result.causes]
    .filter((c) => c.share.p50 >= 0.0005 || (averageShare.get(c.cause) ?? 0) >= 0.0005)
    .sort((a, b) => b.share.p50 - a.share.p50);
  const max = Math.max(...causes.map((c) => Math.max(c.share.p90, averageShare.get(c.cause) ?? 0)));
  const colorOf = (i: number) => (i < SPECTRUM.length ? (SPECTRUM[i] as string) : colors.textTertiary);
  const levers = [...estimate.levers.ranked, ...estimate.levers.unranked];
  const total = causes.reduce((s, c) => s + c.share.p50, 0);

  return (
    <Screen tabs chapter="safety" corner="substances">
      <Reveal index={0}>
        <View style={{ gap: space(1) }}>
          <Label variant="title">{t('causesPage.title')}</Label>
          <Label variant="body" color={colors.textSecondary}>
            {t('causesPage.sub')}
          </Label>
        </View>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <View style={styles.head}>
            <Label variant="headline" style={{ flex: 1 }}>
              {t('causesPage.mixTitle')}
            </Label>
            <SourcesButton focus="causes" />
          </View>
          <View style={styles.stack} accessibilityRole="image" accessibilityLabel={causes.slice(0, 5).map((c) => `${causeText(c.cause)} ${pct(c.share.p50)}%`).join(', ')}>
            {causes.map((c, i) => (
              <View key={c.cause} style={{ flex: c.share.p50 / total, backgroundColor: colorOf(i) }} />
            ))}
          </View>
          <View style={styles.keys}>
            {causes.slice(0, 6).map((c, i) => (
              <View key={c.cause} style={styles.key}>
                <View style={[styles.swatch, { backgroundColor: colorOf(i) }]} />
                <Label variant="micro" color={colors.textSecondary}>
                  {`${causeText(c.cause)} ${pct(c.share.p50)}%`}
                </Label>
              </View>
            ))}
          </View>
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Legend color={colors.textSecondary} tick />
      </Reveal>

      {causes.map((c, i) => {
        const avg = averageShare.get(c.cause) ?? 0;
        const color = colorOf(i);
        const text = t('results.share', { p50: pct(c.share.p50), p10: pct(c.share.p10), p90: pct(c.share.p90) });
        const lowers = levers
          .map((l) => ({ lever: l, change: l.causeChanges.find((x) => x.cause === c.cause) }))
          .filter((x) => x.change && x.change.after < x.change.before - 0.0005)
          .sort((a, b) => (a.change!.after - a.change!.before) - (b.change!.after - b.change!.before));
        const expanded = open === c.cause;
        return (
          <Reveal key={c.cause} index={3 + i}>
            <Animated.View layout={reduce ? undefined : LinearTransition.springify().damping(springs.move.damping)}>
              <Card style={expanded ? { borderColor: color } : undefined}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={`${causeText(c.cause)}. ${text}. ${t('results.averageShare', { value: pct(avg) })}`}
                  onPress={() => setOpen(expanded ? null : c.cause)}
                  style={{ gap: space(1) }}
                >
                  <View style={styles.head}>
                    <View style={[styles.swatch, { backgroundColor: color }]} />
                    <Label variant="headline" style={{ flex: 1 }}>
                      {causeText(c.cause)}
                    </Label>
                    <Label variant="headline" color={color}>
                      {`${pct(c.share.p50)}%`}
                    </Label>
                  </View>
                  <CompareBar you={c.share} average={avg} max={max} color={color} />
                  <View style={styles.head}>
                    <Label variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
                      {text}
                    </Label>
                    <Label variant="caption" color={colors.textTertiary}>
                      {t('results.averageShare', { value: pct(avg) })}
                    </Label>
                  </View>
                </Pressable>
                {expanded ? (
                  <Animated.View entering={reduce ? undefined : FadeIn.duration(200)} style={{ gap: space(1.5) }}>
                    <Label variant="caption" color={colors.textSecondary}>
                      {t('causesPage.lowers')}
                    </Label>
                    {lowers.length === 0 ? <Label variant="body">{t('causesPage.noLevers')}</Label> : null}
                    {lowers.map(({ lever, change }) => (
                      <Pressable
                        key={lever.factor}
                        accessibilityRole="button"
                        onPress={() => router.push({ pathname: '/lever/[id]', params: { id: lever.factor } } as Href)}
                        style={styles.leverRow}
                      >
                        <View style={[styles.mark, { backgroundColor: factorColor(country, lever.factor) }]} />
                        <View style={{ flex: 1 }}>
                          <Label variant="body">{t(`factors.${lever.factor}.lever` as StringKey)}</Label>
                          <Label variant="caption" color={colors.textSecondary}>
                            {t('lever.causeChange', { before: pct(change!.before), after: pct(change!.after) })}
                          </Label>
                        </View>
                        <Icon name="chevron" color={colors.textTertiary} size={16} />
                      </Pressable>
                    ))}
                    <Pressable accessibilityRole="button" onPress={() => openSources(`cause:${c.cause}`)}>
                      <Label variant="caption" color={colors.textSecondary} style={{ textDecorationLine: 'underline' }}>
                        {t('causesPage.whereFrom')}
                      </Label>
                    </Pressable>
                  </Animated.View>
                ) : null}
              </Card>
            </Animated.View>
          </Reveal>
        );
      })}

      <Label variant="caption" color={colors.textSecondary}>
        {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  stack: { flexDirection: 'row', height: 18, borderRadius: radius.pill, overflow: 'hidden', gap: 2 },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) },
  key: { flexDirection: 'row', alignItems: 'center', gap: space(0.75) },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  leverRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingVertical: space(0.5) },
  mark: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
});
