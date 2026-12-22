/**
 * Causes of death: the lifetime chance of each cause for people with these
 * answers, against the average person. Each cause opens to the habits that
 * change its risk, strongest first, with the numbers from the papers.
 * "All other causes combined" sits last in gray: it is a remainder, not one
 * disease.
 */
import { MissingAnswers } from '@/components/MissingAnswers';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { QuestBanner } from '@/components/QuestBanner';
import { BackBar } from '@/components/BackBar';
import { CompareBar } from '@/components/charts';
import { openSources, SourcesButton } from '@/components/ChartCard';
import { Icon } from '@/components/icons';
import { Gate } from '@/components/journey';
import { factorColor, Legend, pct } from '@/components/parts';
import { Button, Card, Eyebrow, IconTile, Label, Reveal, Screen } from '@/components/ui';
import { Years } from '@/years';
import { driversFor } from '@/data/drivers';
import type { Driver, DriverRisk } from '@/data/drivers';
import { bundles } from '@/data/registry';
import { causeText, exposureText, levelText, lowerFirst, REFERENCE, rrDigits } from '@/data/sources';
import type { ModelFactor } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { averageFor, isCountry, resultsFor, userLevel } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { chapterColors, chapterOrder, colors, jobs, radius, space, springs, withAlpha } from '@/theme';
import { useMarkVisit, useRetention } from '@/retention/useRetention';
import { DROPS } from '@/retention/drops';
import { GameIcon } from '@/components/GameIcon';
import { questText } from '@/components/retention';

/** The spectrum in sweep order, one color per cause from the most likely down. */
const SPECTRUM = chapterOrder.map((id) => chapterColors[id]);

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function CausesRoute() {
  return (
    <Gate feature="causes">
      <Causes />
    </Gate>
  );
}

function Causes() {
  useMarkVisit('causes');
  const retention = useRetention();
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
      <MissingAnswers />
    );
  }
  const country = answers.country;
  const averageShare = new Map(average.causes.map((c) => [c.cause, c.share.p50]));
  // The remainder group goes last whatever its size, so it never reads as the top cause.
  const causes = [...estimate.result.causes]
    .filter((c) => c.share.p50 >= 0.0005 || (averageShare.get(c.cause) ?? 0) >= 0.0005)
    .sort((a, b) => (a.cause === 'other' ? 1 : b.cause === 'other' ? -1 : b.share.p50 - a.share.p50));
  const max = Math.max(...causes.map((c) => Math.max(c.share.p90, averageShare.get(c.cause) ?? 0)));
  const colorOf = (i: number) => (causes[i]?.cause === 'other' ? colors.textTertiary : i < SPECTRUM.length ? (SPECTRUM[i] as string) : colors.textTertiary);
  const bundle = bundles[country]();
  const sex = answers.sex === 'female' ? 'female' : 'male';
  const levelOf = (factor: string) => userLevel(answers, factor);
  const levers = [...estimate.levers.ranked, ...estimate.levers.unranked];
  const total = causes.reduce((s, c) => s + c.share.p50, 0);
  // The habit whose change adds the most years is the one costing the most now.
  const worst = estimate.levers.ranked[0] ?? null;
  const topCause = (causes.find((c) => c.cause !== 'other') ?? causes[0])?.cause ?? 'other';
  const nextQuest = retention?.state.today.quests.find((q) => !q.done) ?? null;

  return (
    <Screen>
      <BackBar />
      <QuestBanner />
      <Reveal index={0}>
        <View style={{ gap: space(1) }}>
          <Label variant="title">{t('causesPage.title')}</Label>
          <Label variant="body" color={colors.textSecondary}>
            {t('causesPage.sub')}
          </Label>
        </View>
      </Reveal>

      {worst ? (
        <Reveal index={1}>
          <Card tint={jobs.streak.fill}>
            <Eyebrow label={t('causesPage.worst.eyebrow')} color={jobs.streak.text} />
            <View style={styles.head}>
              <IconTile name="improve" color={jobs.streak.fill} filled />
              <Label variant="headline" style={{ flex: 1 }}>
                {t(`factors.${worst.factor}.lever` as StringKey)}
              </Label>
            </View>
            <View style={styles.head}>
              <Label variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
                {t('causesPage.worst.years')}
              </Label>
              <Years value={worst.yearsGained} source="causes" headline={t('years.headline.lever')} pressable={false} />
            </View>
            <Button label={t('causesPage.worst.cta')} onPress={() => router.push({ pathname: '/lever/[id]', params: { id: worst.factor } } as Href)} />
          </Card>
        </Reveal>
      ) : null}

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
            {causes.map((c, i) => ({ c, i })).filter(({ c, i }) => i < 6 || c.cause === 'other').map(({ c, i }) => (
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
        <Card tint={jobs.primary.fill}>
          <Eyebrow label={t('causesPage.act.eyebrow')} color={jobs.primary.text} />
          <Label variant="headline">{t('causesPage.act.title', { cause: lowerFirst(causeText(topCause)) })}</Label>
          {nextQuest ? (
            <View style={styles.head}>
              <GameIcon name="flag" size={28} />
              <Label variant="body" style={{ flex: 1 }}>
                {questText(nextQuest)}
              </Label>
              <View style={styles.xp}>
                <GameIcon name="drop" size={16} />
                <Label variant="caption" color={jobs.drops.text} style={{ fontWeight: '900' }}>
                  {`+${DROPS.quest}`}
                </Label>
              </View>
            </View>
          ) : (
            <Label variant="body" color={colors.textSecondary}>
              {t('causesPage.act.allDone')}
            </Label>
          )}
          <Button label={t('causesPage.act.cta')} onPress={() => router.navigate('/quests' as Href)} />
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Legend color={colors.textSecondary} tick />
      </Reveal>

      {causes.map((c, i) => {
        const avg = averageShare.get(c.cause) ?? 0;
        const color = colorOf(i);
        // Natural frequencies with one shared denominator read easier than percentages (Zipkin 2014).
        const per = perFor(Math.max(c.share.p50, avg));
        const text = t('causesPage.inN', { n: freq(c.share.p50, per), per: num(per) });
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
                    <IconTile name="causes" color={color} size={36} />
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
                      {t('causesPage.averageInN', { n: freq(avg, per), per: num(per) })}
                    </Label>
                  </View>
                </Pressable>
                {expanded ? (
                  <Animated.View entering={reduce ? undefined : FadeIn.duration(200)} style={{ gap: space(2) }}>
                    {c.cause === 'other' ? (
                      <View style={{ gap: space(0.5) }}>
                        <Label variant="body">{t('causesPage.otherNote1')}</Label>
                        <Label variant="caption" color={colors.textSecondary}>
                          {t('causesPage.otherNote2')}
                        </Label>
                      </View>
                    ) : null}
                    <Drivers drivers={driversFor(bundle, c.cause, sex, levelOf)} cause={c.cause} country={country} fitness={levelOf('fitness')} />
                    {lowers.length > 0 ? (
                      <View style={{ gap: space(1) }}>
                        <Label variant="caption" color={colors.textSecondary}>
                          {t('causesPage.lowers')}
                        </Label>
                        {lowers.map(({ lever, change }) => (
                          <Pressable
                            key={lever.factor}
                            accessibilityRole="button"
                            onPress={() => router.push({ pathname: '/lever/[id]', params: { id: lever.factor } } as Href)}
                            style={styles.leverRow}
                          >
                            <IconTile name="improve" color={factorColor(country, lever.factor)} size={36} />
                            <View style={{ flex: 1 }}>
                              <Label variant="body">{t(`factors.${lever.factor}.lever` as StringKey)}</Label>
                              <Label variant="caption" color={colors.textSecondary}>
                                {t('lever.causeChange', { before: pct(change!.before), after: pct(change!.after) })}
                              </Label>
                            </View>
                            <Icon name="chevron" color={colors.textTertiary} size={18} stroke={2.6} />
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    <Label variant="caption" color={colors.textSecondary}>
                      {t('causesPage.shareNote')}
                    </Label>
                    <Pressable accessibilityRole="button" onPress={() => openSources(`cause:${c.cause}`)}>
                      <Label variant="caption" color={colors.text} style={{ fontWeight: '800', textDecorationLine: 'underline' }}>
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
        {`${t('results.disclaimer1')} ${t('results.disclaimer2')} ${t('results.doctor')}`}
      </Label>
    </Screen>
  );
}

/** "Current smoker, compared with never smoked", or "Per 200 g a day more" for fruit and vegetables. */
function driverExposure(factor: ModelFactor, risk: DriverRisk): string {
  const reference = REFERENCE[factor];
  if (reference === null) return risk.row ? exposureText(risk.row) : t('factors.fruitVeg.per200g');
  return t('sources.exposure', { level: levelText(factor, risk.level), reference: lowerFirst(levelText(factor, reference)) });
}

/** The habit level alone, for plain sentences; fruit and veg has no level, so it keeps its row text. */
function driverLevel(factor: ModelFactor, risk: DriverRisk): string {
  if (REFERENCE[factor] === null) return risk.row ? exposureText(risk.row) : t('factors.fruitVeg.per200g');
  return levelText(factor, risk.level);
}

/** What the risks are compared with, or null when the row says it. */
function driverReference(factor: ModelFactor): string | null {
  const reference = REFERENCE[factor];
  return reference === null || reference === undefined ? null : lowerFirst(levelText(factor, reference));
}

/** One denominator for a cause: per 100 when common, per 1,000 or 10,000 when rare. */
function perFor(p: number): number {
  return p >= 0.01 ? 100 : p >= 0.001 ? 1000 : 10000;
}

/** "3" for 0.3% per 1,000; "less than 1" when it rounds to zero. */
function freq(p: number, per: number): string {
  const n = Math.round(p * per);
  return n < 1 ? t('causesPage.lessThanOne') : num(n);
}

/** A risk ratio in words: "about 16 times the risk", "40% more risk", "13% less risk". */
function rrWords(rr: number): string {
  if (rr >= 2) return t('causesPage.timesWords', { n: num(rr, rr < 10 ? 1 : 0) });
  if (rr >= 1.05) return t('causesPage.moreWords', { n: num(Math.round((rr - 1) * 100)) });
  if (rr <= 0.95) return t('causesPage.lessWords', { n: num(Math.round((1 - rr) * 100)) });
  return t('causesPage.sameWords');
}

type Verdict = 'lowers' | 'raises' | 'neutral' | 'baseline' | 'unknown';

function verdictOf(d: Driver): Verdict {
  if (d.atReference) return 'baseline';
  if (!d.mine) return 'unknown';
  return d.mine.rr <= 0.95 ? 'lowers' : d.mine.rr >= 1.05 ? 'raises' : 'neutral';
}

/**
 * The habits that change one cause's risk, strongest first, in plain words:
 * for each, whether your answer lowers or raises the risk, by how much, and
 * the most any level of that habit changes it. Ranges and study details
 * stay in the sources, one tap away.
 */
function Drivers({ drivers, cause, fitness }: { drivers: Driver[]; cause: string; country: string; fitness: string | null }) {
  const anySpecific = drivers.some((d) => d.specific);
  return (
    <View style={{ gap: space(1.5) }}>
      <View style={{ gap: space(0.5) }}>
        <Label variant="headline">{t('causesPage.drivers')}</Label>
        <Label variant="caption" color={colors.textSecondary}>
          {anySpecific ? t('causesPage.driversHelp') : t('causesPage.noSpecific')}
        </Label>
      </View>
      {drivers.map((d) => {
        const verdict = d.factor === 'fitness' && !fitness ? 'unknown' : verdictOf(d);
        const tone = verdict === 'lowers' ? jobs.primary : verdict === 'raises' ? jobs.risk : jobs.locked;
        return (
          <Pressable
            key={d.factor}
            accessibilityRole="button"
            accessibilityHint={t('causesPage.whereFrom')}
            onPress={() => openSources(`cause:${cause}`)}
            style={styles.driver}
          >
            <View style={styles.head}>
              <Label variant="body" style={{ flex: 1, fontWeight: '800' }}>
                {t(`factors.${d.factor}.name` as StringKey)}
              </Label>
              <View style={[styles.verdict, { backgroundColor: tone.tint }]}>
                <Label variant="caption" color={tone.text} style={{ fontWeight: '900' }}>
                  {t(`causesPage.verdict.${verdict}` as StringKey)}
                </Label>
              </View>
            </View>
            {d.mine && !d.atReference && verdict !== 'unknown' ? (
              <Label variant="body">
                {t('causesPage.youWords', { exposure: lowerFirst(driverLevel(d.factor, d.mine)), effect: rrWords(d.mine.rr) })}
              </Label>
            ) : null}
            {d.factor === 'fitness' ? (
              <Label variant="body">{fitness ? t('causesPage.fitnessYou', { level: lowerFirst(levelText('fitness', fitness)) }) : t('causesPage.fitnessMissing')}</Label>
            ) : null}
            <Label variant="caption" color={colors.textSecondary}>
              {t('causesPage.mostWords', { exposure: lowerFirst(driverLevel(d.factor, d.strongest)), effect: rrWords(d.strongest.rr) })}
              {driverReference(d.factor) ? ` ${t('causesPage.compared', { reference: driverReference(d.factor) as string })}` : ''}
            </Label>
            {d.factor === 'physicalActivity' && fitness ? (
              <Label variant="caption" color={colors.textSecondary}>
                {t('causesPage.throughFitness')}
              </Label>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  xp: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: space(1), paddingVertical: 2, borderRadius: radius.pill, backgroundColor: jobs.drops.tint },
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  stack: { flexDirection: 'row', height: 20, overflow: 'hidden', gap: 3, borderRadius: radius.pill },
  driver: { gap: space(0.75), paddingTop: space(1.5), borderTopWidth: 2, borderTopColor: colors.surface2 },
  verdict: { paddingHorizontal: space(1), paddingVertical: 2, borderRadius: radius.pill },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) },
  key: { flexDirection: 'row', alignItems: 'center', gap: space(0.75) },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  leverRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1), borderRadius: radius.control, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.hairline },
});
