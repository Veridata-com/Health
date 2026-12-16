/**
 * Things to improve: every change the model covers, ranked by the years it
 * adds for people with these answers, then what is already on target, what
 * was answered "not sure", and what was asked but is not in the estimate.
 */
import type { LeverResult } from '@vitalic/engine';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { openSources } from '@/components/ChartCard';
import { Icon } from '@/components/icons';
import { Gate } from '@/components/journey';
import { factorColor } from '@/components/parts';
import { Button, Card, GlowCard, Eyebrow, Label, Reveal, Screen, TextLink } from '@/components/ui';
import { isModelFactor, levelText, MODEL_FACTORS } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { factorOf, isCountry, resultsFor, userLevel } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { bandOpacity, chapterColors, colors, radius, space, withAlpha } from '@/theme';
import { TRACKING } from '@/features';
import { HABITS } from '@/tracking/habits';
import { usePlus } from '@/plus/usePlus';
import { Years } from '@/years';

/** The gain for screen readers: the value for Plus, never for free users. */
const gainText = (l: LeverResult, isPlus: boolean) =>
  isPlus ? t('results.gain', { p50: num(l.yearsGained.p50, 1), p10: num(l.yearsGained.p10, 1), p90: num(l.yearsGained.p90, 1) }) : t('years.hiddenLabel');

/** A bar for the gain with its range, on a shared scale so levers compare. */
function GainBar({ lever, max, color }: { lever: LeverResult; max: number; color: string }) {
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%` as const;
  const g = lever.yearsGained;
  return (
    <View style={styles.track}>
      <View style={[styles.band, { left: pct(g.p10), width: pct(Math.max(0.02 * max, g.p90 - g.p10)), backgroundColor: color, opacity: bandOpacity * 1.6 }]} />
      <View style={[styles.fill, { width: pct(g.p50), backgroundColor: color }]} />
    </View>
  );
}

function LeverCard({ lever, rank, max, country }: { lever: LeverResult; rank: number | null; max: number; country: string }) {
  const color = rank === null ? colors.textSecondary : factorColor(country, lever.factor);
  const name = t(`factors.${lever.factor}.lever` as StringKey);
  const from = isModelFactor(lever.factor) ? levelText(lever.factor, lever.fromLevel) : lever.fromLevel;
  const to = isModelFactor(lever.factor) ? levelText(lever.factor, lever.toLevel) : lever.toLevel;
  const { isPlus } = usePlus();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${gainText(lever, isPlus)}`}
      onPress={() => router.push({ pathname: '/lever/[id]', params: { id: lever.factor } } as Href)}
      style={({ pressed }) => [pressed && { opacity: 0.8 }]}
    >
      <Card>
        <View style={styles.head}>
          {rank !== null ? (
            <View style={[styles.rank, { borderColor: withAlpha(color, 0.6), backgroundColor: withAlpha(color, 0.14) }]}>
              <Label variant="caption" color={color}>
                {num(rank)}
              </Label>
            </View>
          ) : null}
          <Label variant="headline" style={{ flex: 1 }}>
            {name}
          </Label>
          <Icon name="chevron" color={colors.textTertiary} size={18} />
        </View>
        <GainBar lever={lever} max={max} color={color} />
        <View style={styles.meta}>
          <View style={{ flex: 1 }}>
            <Years value={lever.yearsGained} source="improve" headline={t('years.headline.ranking')} pressable={false} showRange />
          </View>
          <Eyebrow label={t('results.grade', { grade: lever.grade })} color={colors.textSecondary} marker={false} />
        </View>
        <Label variant="caption" color={colors.textSecondary}>
          {lever.factor === 'smoking' && lever.fromLevel === 'current' ? t('lever.stopSmoking') : t('lever.nowTarget', { from, to })}
        </Label>
      </Card>
    </Pressable>
  );
}

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function ImproveRoute() {
  return (
    <Gate feature="breakdown">
      <Improve />
    </Gate>
  );
}

function Improve() {
  const { answers, loaded } = useQuiz();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const { isPlus } = usePlus();
  if (!estimate || !isCountry(answers.country)) {
    return (
      <Screen>
        <Label variant="body">{t('results.missing')}</Label>
      </Screen>
    );
  }
  const country = answers.country;
  const { ranked, unranked } = estimate.levers;
  const max = Math.max(0.5, ...[...ranked, ...unranked].map((l) => l.yearsGained.p90));
  const top = ranked[0];
  const leverIds = new Set([...ranked, ...unranked].map((l) => l.factor));
  // With a fitness value, exercise counts through fitness; without one, fitness is left out.
  const fitnessKnown = userLevel(answers, 'fitness') !== null;
  const others = MODEL_FACTORS.filter((f) => !leverIds.has(f) && f !== 'fitness' && !(fitnessKnown && f === 'physicalActivity'));
  // Factors with a lever target but no change to suggest: on target, or the studies do not back a change.
  const onTarget = others.filter((f) => factorOf(country, f)?.leverTarget !== undefined && userLevel(answers, f) !== null);
  const unsure = others.filter((f) => factorOf(country, f)?.leverTarget && userLevel(answers, f) === null);
  const trackable = (factor: string) => TRACKING && HABITS.some((h) => h.factor === factor);

  return (
    <Screen chapter="movement" corner="food">
      <BackBar />
      <Reveal index={0}>
        <View style={{ gap: space(1) }}>
          <Label variant="title">{t('improve.title')}</Label>
          <Label variant="body" color={colors.textSecondary}>
            {t('improve.sub')}
          </Label>
        </View>
      </Reveal>

      {top ? (
        <Reveal index={1}>
          <GlowCard gradient={[factorColor(country, top.factor), chapterColors.food]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t(`factors.${top.factor}.lever` as StringKey)}. ${gainText(top, isPlus)}`} onPress={() => router.push({ pathname: '/lever/[id]', params: { id: top.factor } } as Href)} style={{ gap: space(1.5) }}>
              <Label variant="caption" color={factorColor(country, top.factor)}>
                {t('improve.first')}
              </Label>
              <Label variant="title">{t(`factors.${top.factor}.lever` as StringKey)}</Label>
              <Years value={top.yearsGained} source="improve" headline={t('years.headline.ranking')} size="hero" pressable={false} hint />
              {isPlus ? <Label variant="headline">{t('improve.years', { p10: num(top.yearsGained.p10, 1), p90: num(top.yearsGained.p90, 1) })}</Label> : null}
              <GainBar lever={top} max={max} color={factorColor(country, top.factor)} />
            </Pressable>
            <View style={styles.actions}>
              <TextLink label={t('common.sources')} onPress={() => openSources(top.factor)} />
              {trackable(top.factor) ? <TextLink label={t('improve.track')} onPress={() => router.navigate('/home' as Href)} /> : null}
            </View>
          </GlowCard>
        </Reveal>
      ) : (
        <Reveal index={1}>
          <Card>
            <Label variant="body">{t('results.noLevers')}</Label>
          </Card>
        </Reveal>
      )}

      {ranked.slice(1).map((l, i) => (
        <Reveal key={l.factor} index={2 + i}>
          <LeverCard lever={l} rank={i + 2} max={max} country={country} />
        </Reveal>
      ))}

      {unranked.length > 0 ? (
        <Reveal index={2 + ranked.length}>
          <View style={{ gap: space(2) }}>
            <Label variant="headline">{t('results.unranked')}</Label>
            {unranked.map((l) => (
              <LeverCard key={l.factor} lever={l} rank={null} max={max} country={country} />
            ))}
          </View>
        </Reveal>
      ) : null}

      {onTarget.length > 0 ? (
        <Reveal index={3 + ranked.length}>
          <Card>
            <Label variant="headline">{t('improve.noChangeTitle')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('improve.noChangeBody')}
            </Label>
            {onTarget.map((f) => (
              <Pressable key={f} accessibilityRole="button" onPress={() => openSources(f)} style={styles.listRow}>
                <View style={[styles.dot, { backgroundColor: factorColor(country, f) }]} />
                <Label variant="body" style={{ flex: 1 }}>
                  {t(`factors.${f}.name` as StringKey)}
                </Label>
                <Label variant="caption" color={colors.textSecondary}>
                  {levelText(f, userLevel(answers, f) as string)}
                </Label>
              </Pressable>
            ))}
          </Card>
        </Reveal>
      ) : null}

      {fitnessKnown && !leverIds.has('physicalActivity') ? (
        <Reveal index={4 + ranked.length}>
          <Pressable accessibilityRole="button" onPress={() => openSources('physicalActivity')}>
            <Card>
              <Label variant="headline">{t('factors.physicalActivity.name')}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {t('improve.throughFitness')}
              </Label>
            </Card>
          </Pressable>
        </Reveal>
      ) : null}

      {!fitnessKnown ? (
        <Reveal index={4 + ranked.length}>
          <Card>
            <View style={styles.listRow}>
              <View style={[styles.dot, { backgroundColor: factorColor(country, 'fitness') }]} />
              <Label variant="headline" style={{ flex: 1 }}>
                {t('factors.fitness.name')}
              </Label>
            </View>
            <Label variant="caption" color={colors.textSecondary}>
              {t('improve.addFitness')}
            </Label>
            <View style={styles.actions}>
              <TextLink label={t('results.change')} onPress={() => router.push('/quiz')} />
              <TextLink label={t('common.sources')} onPress={() => openSources('fitness')} />
            </View>
          </Card>
        </Reveal>
      ) : null}

      {unsure.length > 0 ? (
        <Reveal index={4 + ranked.length}>
          <Card>
            <Label variant="headline">{t('improve.unsureTitle')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('improve.unsureBody')}
            </Label>
            {unsure.map((f) => (
              <View key={f} style={styles.listRow}>
                <View style={[styles.dot, { backgroundColor: factorColor(country, f) }]} />
                <Label variant="body">{t(`factors.${f}.name` as StringKey)}</Label>
              </View>
            ))}
            <TextLink label={t('results.change')} onPress={() => router.push('/quiz')} />
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={5 + ranked.length}>
        <Pressable accessibilityRole="button" onPress={() => openSources('outside')}>
          <Card>
            <View style={styles.head}>
              <Label variant="headline" style={{ flex: 1 }}>
                {t('improve.outsideTitle')}
              </Label>
              <Icon name="chevron" color={colors.textTertiary} size={18} />
            </View>
            <Label variant="caption" color={colors.textSecondary}>
              {t('improve.outsideBody')}
            </Label>
          </Card>
        </Pressable>
      </Reveal>

      <Reveal index={6 + ranked.length}>
        <Button label={t('results.whatIf')} gradient={[chapterColors.movement, chapterColors.food]} onPress={() => router.push('/what-if' as Href)} />
      </Reveal>
      <Label variant="caption" color={colors.textSecondary}>
        {`${t('results.disclaimer1')} ${t('results.disclaimer2')}`}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  rank: { width: 32, height: 32, borderRadius: radius.control, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  track: { height: 10, borderRadius: radius.control, backgroundColor: colors.surface2, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, borderRadius: radius.control },
  fill: { position: 'absolute', top: 2, bottom: 2, left: 0, borderRadius: radius.control },
  actions: { flexDirection: 'row', gap: space(3) },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), minHeight: 36 },
  dot: { width: 8, height: 8, borderRadius: 1 },
});
