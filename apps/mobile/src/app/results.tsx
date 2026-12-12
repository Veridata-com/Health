/**
 * Results home. Every number opens the source sheet at the part it comes from.
 */
import type { LeverResult, Percentiles } from '@vitalic/engine';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Label, Screen, TextLink } from '@/components/ui';
import { bundles } from '@/data/registry';
import { causeText } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { isCountry, nationalAtAge, resultsFor } from '@/model/run';
import { hasCore } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { bandOpacity, chapterColors, colors, radius, space } from '@/theme';
import type { ChapterId } from '@/theme';

const TOP_CAUSES = 5;

function openSources(focus: string) {
  router.push({ pathname: '/sources', params: { focus } } as Href);
}

/** A block that opens the source sheet at one section. */
function Sourced({ focus, label, children }: { focus: string; label: string; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('results.tapHint')}
      onPress={() => openSources(focus)}
      style={({ pressed }) => [styles.sourced, pressed && { opacity: 0.7 }]}
    >
      {children}
    </Pressable>
  );
}

const pct = (share: number) => num(share * 100, share < 0.01 ? 1 : 0);

function LeverRow({ lever, color }: { lever: LeverResult; color: string }) {
  const name = t(`factors.${lever.factor}.lever` as StringKey);
  const gain = t('results.gain', { p50: num(lever.yearsGained.p50, 1), p10: num(lever.yearsGained.p10, 1), p90: num(lever.yearsGained.p90, 1) });
  return (
    <Sourced focus={lever.factor} label={`${name}. ${gain}`}>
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

/** Share of deaths as a band from p10 to p90 with a mark at the median. */
function ShareBar({ share, max, color }: { share: Percentiles; max: number; color: string }) {
  const x = (v: number) => `${Math.min(100, (v / max) * 100)}%` as const;
  return (
    <View style={styles.track}>
      <View style={[styles.band, { left: x(share.p10), width: `${Math.max(1, ((share.p90 - share.p10) / max) * 100)}%`, backgroundColor: color, opacity: bandOpacity }]} />
      <View style={[styles.mark, { left: x(share.p50), backgroundColor: color }]} />
    </View>
  );
}

export default function Results() {
  const { answers, loaded } = useQuiz();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);

  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.base }} />;
  if (!estimate || !hasCore(answers) || !isCountry(answers.country) || typeof answers.age !== 'number') {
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
  const factors = bundles[country]().factors;
  const chapterOf = (id: string) => chapterColors[(factors.find((f) => f.id === id)?.chapter ?? 'you') as ChapterId];
  const causes = [...result.causes].sort((a, b) => b.share.p50 - a.share.p50).slice(0, TOP_CAUSES);
  const causeMax = Math.max(...causes.map((c) => c.share.p90));
  const accent = chapterColors.you;

  const hero = t('results.hero', { value: num(le.p50) });
  const range = t('results.range', { low: num(le.p10), high: num(le.p90) });

  return (
    <Screen>
      <Sourced focus="method" label={`${t('results.label')} ${hero}. ${range}`}>
        <View style={{ gap: space(1) }}>
          <Label variant="body" color={colors.textSecondary}>
            {t('results.label')}
          </Label>
          <Label variant="hero" color={accent}>
            {hero}
          </Label>
          <Label variant="headline">{range}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('results.rangeHelp')}
          </Label>
          <Label variant="body">
            {t('results.spread', { low: num(result.ageAtDeathMiddle80.low), high: num(result.ageAtDeathMiddle80.high) })}
          </Label>
        </View>
      </Sourced>

      <Card>
        <Sourced focus="lifeTable" label={t('results.national', { country: t(`countries.${country}` as StringKey), age, value: num(national, 1) })}>
          <View style={{ gap: space(0.5) }}>
            <Label variant="body">{t('results.national', { country: t(`countries.${country}` as StringKey), age, value: num(national, 1) })}</Label>
            <Label variant="headline" color={accent}>
              {t('results.diff', { sign: diff >= 0 ? '+' : '−', value: num(Math.abs(diff), 1) })}
            </Label>
          </View>
        </Sourced>
      </Card>

      <Card>
        <Label variant="title">{t('results.leversTitle')}</Label>
        {levers.ranked.length === 0 && levers.unranked.length === 0 ? <Label variant="body">{t('results.noLevers')}</Label> : null}
        {levers.ranked.map((l) => (
          <LeverRow key={l.factor} lever={l} color={chapterOf(l.factor)} />
        ))}
        {levers.unranked.length > 0 ? (
          <Label variant="caption" color={colors.textSecondary}>
            {t('results.unranked')}
          </Label>
        ) : null}
        {levers.unranked.map((l) => (
          <LeverRow key={l.factor} lever={l} color={colors.textSecondary} />
        ))}
      </Card>

      <Card>
        <Label variant="title">{t('results.causesTitle')}</Label>
        {causes.map((c) => {
          const text = t('results.share', { p50: pct(c.share.p50), p10: pct(c.share.p10), p90: pct(c.share.p90) });
          return (
            <Sourced key={c.cause} focus="causes" label={`${causeText(c.cause)}. ${text}`}>
              <View style={{ flex: 1, gap: space(0.5) }}>
                <View style={styles.causeHead}>
                  <Label variant="body" style={{ flex: 1 }}>
                    {causeText(c.cause)}
                  </Label>
                  <Label variant="caption" color={colors.textSecondary}>
                    {text}
                  </Label>
                </View>
                <ShareBar share={c.share} max={causeMax} color={accent} />
              </View>
            </Sourced>
          );
        })}
      </Card>

      <View style={{ gap: space(1) }}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('results.tapHint')}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
        </Label>
      </View>
      <View style={styles.links}>
        <TextLink label={t('results.sources')} onPress={() => openSources('method')} />
        <TextLink label={t('results.change')} onPress={() => router.replace('/quiz')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: { gap: space(2), alignItems: 'flex-start' },
  sourced: { flexDirection: 'row', gap: space(1.5), alignItems: 'flex-start' },
  leverMark: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  causeHead: { flexDirection: 'row', gap: space(1), alignItems: 'baseline' },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, borderRadius: radius.pill },
  mark: { position: 'absolute', top: 0, bottom: 0, width: 3, marginLeft: -1.5, borderRadius: 1.5 },
});
