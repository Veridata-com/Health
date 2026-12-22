/**
 * The You tab: the estimate, with the way into causes, the habit breakdown,
 * trends and share cards, each showing its lock while the path has not
 * reached it. Every number opens the source sheet at the part it comes
 * from, and every chart has its Sources button top right.
 */
import { MissingAnswers } from '@/components/MissingAnswers';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AgeAtDeathChart, CompareBar, SurvivalChart } from '@/components/charts';
import { ChartCard } from '@/components/ChartCard';
import { HeroGauge } from '@/components/HeroGauge';
import { AvatarView } from '@/avatar/AvatarView';
import { useAvatar } from '@/avatar/useAvatar';
import { CAUSES_INTRO_HREF, UnlockCausesCard } from '@/components/UnlockCausesCard';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { featureName, featureTeaser, LockBadge, useOpenFeature } from '@/components/journey';
import { factorColor, Legend, pct, Sourced } from '@/components/parts';
import { useCountUp } from '@/components/CountUp';
import { Button, Card, cardContentWidth, GlowCard, IconTile, Label, Reveal, Screen } from '@/components/ui';
import { TopBar } from '@/components/TopBar';
import { causeText } from '@/data/sources';
import { TRACKING } from '@/features';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { unlockDay } from '@/journey/engine';
import type { FeatureId } from '@/journey/engine';
import { useJourney } from '@/journey/useJourney';
import { averageFor, isCountry, nationalAtAge, resultsFor } from '@/model/run';
import { useUsername } from '@/profile/useUsername';
import { hasCore } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { useRetention } from '@/retention/useRetention';
import { chapterColors, colors, jobs, radius, space } from '@/theme';
import type { ChapterId } from '@/theme';
import { PlusResultCard } from '@/plus/ResultCard';
import { Years } from '@/years';
import { NunioVerdict } from '@/components/NunioVerdict';
import { Hourglass } from '@/components/Hourglass';
import { DietVarietyCard } from '@/components/DietVarietyCard';

/** The ways deeper from the estimate; trends need tracking, so the web leaves them out. */
const ENTRIES: { feature: FeatureId; icon: IconName; chapter: ChapterId; tracking?: boolean }[] = [
  { feature: 'causes', icon: 'causes', chapter: 'safety' },
  { feature: 'breakdown', icon: 'improve', chapter: 'movement' },
  { feature: 'trends', icon: 'progress', chapter: 'mind', tracking: true },
  { feature: 'share', icon: 'arrow', chapter: 'you' },
];

/** A way into one part of the app, grey with its day while still locked. */
function Entry({ feature, icon, chapter }: { feature: FeatureId; icon: IconName; chapter: ChapterId }) {
  const journey = useJourney();
  const open = useOpenFeature();
  const locked = !journey.unlocked(feature);
  // Causes open with the first logged day, so the locked card leads straight to it.
  const onPress = () => (locked && feature === 'causes' && TRACKING ? router.push(CAUSES_INTRO_HREF) : open(feature));
  return (
    <Card onPress={onPress} style={locked ? { ...styles.entry, ...styles.lockedEntry } : styles.entry} accessibilityLabel={featureName(feature)}>
      <View style={styles.rowHead}>
        <IconTile name={icon} color={locked ? jobs.locked.text : chapterColors[chapter]} />
        <View style={{ flex: 1 }} />
        {locked ? <LockBadge day={unlockDay(feature)} /> : <Icon name="chevron" color={colors.textTertiary} size={18} stroke={2.6} />}
      </View>
      <Label variant="headline" color={locked ? colors.textSecondary : colors.text}>
        {featureName(feature)}
      </Label>
      <Label variant="caption" color={colors.textSecondary}>
        {featureTeaser(feature)}
      </Label>
    </Card>
  );
}

function Chip({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} color={jobs.drops.text} size={18} stroke={2.4} />
      <Label variant="caption" color={colors.text} style={{ fontWeight: '800' }}>
        {label}
      </Label>
    </Pressable>
  );
}

export default function Results() {
  const { answers, loaded } = useQuiz();
  const { width } = useWindowDimensions();
  const retention = useRetention();
  const journey = useJourney();
  const open = useOpenFeature();
  const { name } = useUsername();
  const avatar = useAvatar();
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

  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  if (!ready || !estimate || !average || !isCountry(answers.country) || typeof answers.age !== 'number') {
    return (
      <MissingAnswers tabs />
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
  const chartWidth = cardContentWidth(width);
  const countryName = t(`countries.${country}` as StringKey);
  const range = t('results.range', { low: num(le.p10, 1), high: num(le.p90, 1) });
  const nationalText = t('results.national', { country: countryName, age, value: num(national, 1) });

  const top = levers.ranked[0];
  const gaugeSize = Math.min(cardContentWidth(width) - space(1), 320);

  return (
    <Screen tabs>
      {TRACKING ? <TopBar state={retention?.state ?? null} /> : null}
      <View style={styles.header}>
        {avatar ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('avatar.edit')} onPress={() => router.push('/avatar' as Href)}>
            <AvatarView avatar={avatar} size={52} />
          </Pressable>
        ) : null}
        <Label variant="title" style={{ flex: 1 }}>
          {name ? t('results.named', { name }) : t('tabs.results')}
        </Label>
        <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} hitSlop={8} onPress={() => router.push('/settings' as Href)} style={styles.gear}>
          <Icon name="settings" color={colors.textSecondary} size={24} stroke={2.4} />
        </Pressable>
      </View>
      <Reveal index={0}>
        <GlowCard gradient={[jobs.plus.fill, jobs.plus.fill]} style={{ alignItems: 'center' }}>
          <Sourced focus="method" label={`${t('results.label')} ${t('results.hero', { value: num(le.p50) })}. ${range}`}>
            <View style={{ alignItems: 'center', gap: space(1), flex: 1 }}>
              <Hourglass />
              {/* Number first, label second. */}
              <HeroGauge age={age} p10={le.p10} p50={le.p50} p90={le.p90} size={gaugeSize}>
                <Label variant="hero" color={accent}>
                  {t('results.hero', { value: num(hero) })}
                </Label>
                <Label variant="caption" color={colors.textSecondary}>
                  {t('results.years')}
                </Label>
              </HeroGauge>
              <Label variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
                {t('results.labelAfter')}
              </Label>
              <Label variant="headline">{range}</Label>
              <Label variant="caption" color={colors.textSecondary} style={{ textAlign: 'center' }}>
                {t('results.rangeHelp')}
              </Label>
              {/* Guideline 1.4.1: the reminder to see a doctor sits next to the number. */}
              <Label variant="caption" color={colors.textSecondary} style={{ textAlign: 'center', fontWeight: '800' }}>
                {t('results.doctor')}
              </Label>
            </View>
          </Sourced>
          <Sourced focus="lifeTable" label={nationalText}>
            <View style={{ alignItems: 'center', gap: space(1), flex: 1 }}>
              <Label variant="title" color={diff >= 0 ? jobs.primary.text : jobs.streak.text} style={{ textAlign: 'center' }}>
                {t('results.diff', { sign: diff >= 0 ? '+' : '−', value: num(Math.abs(diff), 1) })}
              </Label>
              <Label variant="caption" color={colors.textSecondary}>
                {nationalText}
              </Label>
            </View>
          </Sourced>
        </GlowCard>
        <View style={{ marginTop: space(1.5) }}>
          <NunioVerdict diff={diff} />
        </View>
        <View style={{ marginTop: space(1.5) }}>
          <Button label={t('shareResult.open')} variant="outline" onPress={() => router.push('/share-result' as Href)} />
        </View>
      </Reveal>

      {TRACKING && !journey.unlocked('causes') ? (
        <Reveal index={1}>
          <UnlockCausesCard />
        </Reveal>
      ) : null}

      <Reveal index={1}>
        <View style={{ gap: space(1.5) }}>
          <Label variant="title">{t('tabScreens.youMore')}</Label>
          <View style={styles.grid}>
            {ENTRIES.filter((e) => TRACKING || !e.tracking).map((e) => (
              <View key={e.feature} style={styles.gridItem}>
                <Entry {...e} />
              </View>
            ))}
          </View>
        </View>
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
          <Card onPress={() => open('breakdown')} accessibilityLabel={t('results.leversTitle')}>
            <View style={styles.rowHead}>
              <Label variant="headline" style={styles.cardTitle}>
                {t('results.leversTitle')}
              </Label>
              {journey.unlocked('breakdown') ? <Icon name="chevron" color={colors.textTertiary} size={18} stroke={2.6} /> : <LockBadge day={unlockDay('breakdown')} />}
            </View>
            {top ? (
              <View style={styles.leverRow}>
                <IconTile name="improve" color={factorColor(country, top.factor)} />
                <View style={{ flex: 1, gap: space(0.5) }}>
                  <Label variant="headline">{t(`factors.${top.factor}.lever` as StringKey)}</Label>
                  <Years value={top.yearsGained} source="result" headline={t('years.headline.lever')} pressable={false} showRange />
                </View>
              </View>
            ) : (
              <Label variant="body">{t('results.noLevers')}</Label>
            )}
            <Label variant="caption" color={colors.text} style={{ fontWeight: '800', textDecorationLine: 'underline' }}>
              {t('results.seeAllChanges', { count: levers.ranked.length + levers.unranked.length })}
            </Label>
          </Card>
      </Reveal>

      <Reveal index={4}>
          <Card onPress={() => (!journey.unlocked('causes') && TRACKING ? router.push(CAUSES_INTRO_HREF) : open('causes'))} accessibilityLabel={t('results.causesTitle')}>
            <View style={styles.rowHead}>
              <Label variant="headline" style={styles.cardTitle}>
                {t('results.causesTitle')}
              </Label>
              {journey.unlocked('causes') ? <Icon name="chevron" color={colors.textTertiary} size={18} stroke={2.6} /> : <LockBadge day={unlockDay('causes')} />}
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
            <Label variant="caption" color={colors.text} style={{ fontWeight: '800', textDecorationLine: 'underline' }}>
              {t('results.seeAllCauses', { count: causes.length })}
            </Label>
          </Card>
      </Reveal>

      <Reveal index={5}>
        <DietVarietyCard />
      </Reveal>

      <Reveal index={5}>
        <View style={styles.chips}>
          <Chip icon="improve" label={t('share.open')} onPress={() => open('share')} />
          <Chip icon="estimate" label={t('results.whatIf')} onPress={() => open('whatIf')} />
          <Chip icon="causes" label={t('results.sources')} onPress={() => router.push('/library' as Href)} />
          <Chip icon="today" label={t('results.methodology')} onPress={() => router.push('/methodology' as Href)} />
          <Chip icon="progress" label={t('results.change')} onPress={() => router.replace('/quiz')} />
        </View>
      </Reveal>

      {TRACKING ? <PlusResultCard /> : null}
      <View style={{ gap: space(1) }}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('results.tapHint')}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {`${t('results.disclaimer1')} ${t('results.disclaimer2')} ${t('results.doctor')}`}
        </Label>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  header: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  gear: { width: 44, height: 44, borderRadius: radius.control, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1, fontSize: 21, lineHeight: 27 },
  leverRow: { flexDirection: 'row', gap: space(1.5), alignItems: 'center' },
  causeHead: { flexDirection: 'row', gap: space(1), alignItems: 'baseline' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -space(0.75) },
  gridItem: { width: '50%', padding: space(0.75) },
  entry: { flex: 1, gap: space(1), padding: space(2) },
  lockedEntry: { backgroundColor: jobs.locked.tint, borderColor: jobs.locked.fill },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(0.75),
    paddingHorizontal: space(1.5),
    paddingVertical: space(1),
    borderRadius: radius.pill,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.hairline,
    backgroundColor: colors.base,
  },
});
