/**
 * The source sheet. Opens at the section for the number that was tapped.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Eyebrow, Label, TextLink } from '@/components/ui';
import { TRACKING } from '@/features';
import { baselines, bundles } from '@/data/registry';
import { causeText, ehisLinks, exposureText, levelText, MODEL_FACTORS, rowLevel, rowsFor, rrDigits, sexText, SOURCE_ROWS } from '@/data/sources';
import type { ModelFactor, SourceRow } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { FULL_RUNS, isCountry, userLevel } from '@/model/run';
import { fitnessNorm, relativeMets, WATCH_LINK, WATCH_SD } from '@/quiz/fitness';
import { fitnessSourceOf } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import type { Answers } from '@/quiz/definition';
import { chapterColors, colors, radius, space, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';
import { useMarkVisit } from '@/retention/useRetention';

function Section({ id, title, onY, children }: { id: string; title: string; onY: (id: string, y: number) => void; children: ReactNode }) {
  return (
    <View onLayout={(e) => onY(id, e.nativeEvent.layout.y)}>
      <Card>
        <Label variant="headline" style={{ fontSize: 21, lineHeight: 27 }}>
          {title}
        </Label>
        {children}
      </Card>
    </View>
  );
}

const open = (url: string) => () => {
  Linking.openURL(url);
};

const digits = rrDigits;

function RowCard({ row, mine, color }: { row: SourceRow; mine: boolean; color: string }) {
  const rr = row.rr as number;
  return (
    <View style={[styles.row, mine && { borderColor: color, backgroundColor: withAlpha(color, 0.05) }]}>
      {mine ? <Eyebrow label={t('sources.yourLevel')} color={color} /> : null}
      <Label variant="body">{exposureText(row)}</Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.who', { sex: sexText(row.sex), cause: causeText(row.cause) })}
      </Label>
      <Label variant="headline">{t('sources.rr', { rr: num(rr, digits(rr)) })}</Label>
      {row.low !== null && row.high !== null && row.ciLevel !== null ? (
        <Label variant="caption" color={colors.textSecondary}>
          {t('sources.interval', { ci: row.ciLevel, low: num(row.low, digits(row.low)), high: num(row.high, digits(row.high)) })}
        </Label>
      ) : null}
      <Label variant="caption" color={colors.textSecondary}>
        {`${row.citation}. ${t('sources.grade', { grade: row.grade })}`}
      </Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.where', { location: row.location })}
      </Label>
      <TextLink label={t('sources.open')} onPress={open(row.link)} />
    </View>
  );
}

interface RoadRate {
  own: boolean;
  deaths: number;
  kmMillion: number;
  perBillionKm: number;
  low: number;
  high: number;
  countryDeaths: number;
  pooledCountries: number;
}
interface RoadStats {
  years: string[];
  car: RoadRate;
  moto: RoadRate;
}

/** The road death rate behind the car and motorbike risks, for the user's country. */
function RoadCard({ kind, road, country, color }: { kind: 'car' | 'moto'; road: RoadStats; country: string; color: string }) {
  const r = road[kind];
  const years = road.years.join(', ');
  return (
    <View style={[styles.row, { borderColor: color }]}>
      <Label variant="body">
        {r.own
          ? t(kind === 'car' ? 'sources.road.car' : 'sources.road.moto', { country, years, deaths: num(r.deaths), km: num(r.kmMillion) })
          : t('sources.road.pooled', { country, count: r.pooledCountries, deaths: num(r.deaths), km: num(r.kmMillion) })}
      </Label>
      <Label variant="headline">{t('sources.road.rate', { rate: num(r.perBillionKm, 1) })}</Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.road.interval', { low: num(r.low, 1), high: num(r.high, 1) })}
      </Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.road.only')}
      </Label>
      <TextLink label={t('sources.open')} onPress={open('https://ec.europa.eu/eurostat/databrowser/view/tran_sf_roadve/default/table')} />
    </View>
  );
}

export default function Sources() {
  useMarkVisit('sources');
  const params = useLocalSearchParams<{ focus?: string }>();
  const focusCause = params.focus?.startsWith('cause:') ? params.focus.slice(6) : null;
  const focus = focusCause ? 'cause' : params.focus;
  const { answers } = useQuiz();
  const scroll = useRef<ScrollViewInstance>(null);
  const jumped = useRef(false);

  const country = isCountry(answers.country) ? answers.country : null;
  const sex = answers.sex === 'female' ? 'female' : 'male';
  const baseline = useMemo(() => (country ? baselines[country][sex]() : null), [country, sex]);
  const bundle = useMemo(() => (country ? bundles[country]() : null), [country]);

  const onY = (id: string, y: number) => {
    if (jumped.current || id !== focus) return;
    jumped.current = true;
    scroll.current?.scrollTo({ y: Math.max(0, y - space(2)), animated: false });
  };

  const countryName = country ? t(`countries.${country}` as StringKey) : '';
  const lifeTableText = (): string => {
    if (!baseline) return '';
    const id = baseline.lifeTable.sourceId;
    const values = { country: countryName, year: baseline.lifeTable.year };
    if (country === 'XX') return t('sources.lifeTableOther');
    if (baseline.approximate) return t('sources.lifeTableApprox', values);
    if (id.startsWith('ons:')) return t('sources.lifeTableOns', values);
    if (id.startsWith('nchs:')) return t('sources.lifeTableCdc', values);
    return t('sources.lifeTable', values);
  };
  const causesText = (): string => {
    const values = { country: countryName, years: baseline?.causeShares.years.join(', ') ?? '' };
    if (baseline?.approximate) return t('sources.causesApprox');
    if (baseline?.causeShares.sourceId.startsWith('cdc')) return t('sources.causesCdc', values);
    return t('sources.causesBody', values);
  };
  const pooledHabits = bundle ? bundle.factors.some((f) => f.prevalence.some((p) => p.sourceId.includes(':EU'))) : false;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Label variant="title">{t('sources.title')}</Label>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        {focusCause ? (
          <Section id="cause" title={causeText(focusCause)} onY={onY}>
            <Label variant="body">{causesText()}</Label>
            {baseline ? <TextLink label={t('sources.open')} onPress={open(baseline.causeShares.url)} /> : null}
            <Label variant="headline">{t('sources.causeFactors')}</Label>
            {MODEL_FACTORS.flatMap((f) => rowsFor(f, sex))
              .filter((r) => r.role !== 'mediation')
              .filter((r) => r.cause === focusCause || r.cause === 'all' || (r.cause === 'allCancer' && focusCause.toLowerCase().includes('cancer')) || (r.cause === 'allCancer' && focusCause === 'melanoma'))
              .map((r) => (
                <RowCard key={r.id} row={r} mine={rowLevel(r) === userLevel(answers, r.factor)} color={chapterColors.you} />
              ))}
          </Section>
        ) : null}

        <Section id="method" title={t('sources.methodTitle')} onY={onY}>
          <Label variant="body">{t('sources.method1')}</Label>
          <Label variant="body">{t('sources.method2')}</Label>
          <Label variant="body">{t('sources.method3', { runs: num(FULL_RUNS) })}</Label>
          <Label variant="body">{t('sources.method4')}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('sources.disclaimer')}
          </Label>
        </Section>

        {TRACKING ? (
          <Section id="tracking" title={t('sources.trackingTitle')} onY={onY}>
            {(['tracking1', 'tracking2', 'tracking3', 'tracking4', 'tracking5', 'tracking6', 'tracking7', 'tracking8', 'tracking9', 'tracking10'] as const).map((k) => (
              <Label key={k} variant="body">
                {t(`sources.${k}`, { runs: num(FULL_RUNS) })}
              </Label>
            ))}
          </Section>
        ) : null}

        {baseline ? (
          <Section id="lifeTable" title={t('sources.lifeTableTitle')} onY={onY}>
            <Label variant="body">{lifeTableText()}</Label>
            <Label variant="body">{t('sources.officialE0', { value: num(baseline.lifeTable.officialE0, 1) })}</Label>
            <TextLink label={t('sources.open')} onPress={open(baseline.lifeTable.url)} />
          </Section>
        ) : null}

        {baseline ? (
          <Section id="causes" title={t('sources.causesTitle')} onY={onY}>
            <Label variant="body">{causesText()}</Label>
            <TextLink label={t('sources.open')} onPress={open(baseline.causeShares.url)} />
          </Section>
        ) : null}

        {bundle ? (
          <Section id="habits" title={t('sources.habitsTitle')} onY={onY}>
            <Label variant="body">{pooledHabits ? t('sources.habitsPooled') : t('sources.habitsBody', { country: countryName })}</Label>
            {ehisLinks(bundle.factors.flatMap((f) => f.prevalence.map((p) => p.sourceId))).map((url) => (
              <TextLink key={url} label={url.split('/view/')[1]?.split('/')[0] ?? url} onPress={open(url)} />
            ))}
            <Label variant="body">{t('sources.sleepMix')}</Label>
            <TextLink label="NCHS Health E-Stat" onPress={open('https://www.cdc.gov/nchs/data/hestat/sleep04-06/sleep04-06.htm')} />
            <Label variant="body">{t('sources.fitnessMix')}</Label>
            <TextLink label={HUNT_CITATION} onPress={open(HUNT_LINK)} />
          </Section>
        ) : null}

        {MODEL_FACTORS.map((factor: ModelFactor) => {
          const chapter = (bundle?.factors.find((f) => f.id === factor)?.chapter ?? 'you') as ChapterId;
          const color = chapterColors[chapter];
          const mine = userLevel(answers, factor);
          const rows = rowsFor(factor, sex);
          const sorted = [...rows.filter((r) => rowLevel(r) === mine), ...rows.filter((r) => rowLevel(r) !== mine)];
          return (
            <Section key={factor} id={factor} title={t(`factors.${factor}.name` as StringKey)} onY={onY}>
              {mine ? (
                <Label variant="body" color={color}>
                  {`${t('sources.yourLevel')}: ${levelText(factor, mine)}`}
                </Label>
              ) : null}
              {sorted.map((r) => (
                <RowCard key={r.id} row={r} mine={rowLevel(r) === mine} color={color} />
              ))}
              {factor === 'fitness' ? <FitnessCard answers={answers} color={color} /> : null}
              {(factor === 'carTravel' || factor === 'motorbike') && bundle ? (
                <RoadCard kind={factor === 'carTravel' ? 'car' : 'moto'} road={(bundle as unknown as { road: RoadStats }).road} country={countryName} color={color} />
              ) : null}
            </Section>
          );
        })}
        <Section id="outside" title={t('sources.outsideTitle')} onY={onY}>
          <Label variant="body">{t('sources.outsideBody')}</Label>
          {OUTSIDE_ROWS.map((r) => (
            <View key={r.id} style={styles.row}>
              <Label variant="headline">{r.citation}</Label>
              <Label variant="body" color={colors.textSecondary}>
                {t(`sources.outside.${r.id}` as StringKey)}
              </Label>
              <TextLink label={t('sources.open')} onPress={open(r.link)} />
            </View>
          ))}
        </Section>
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t('sources.close')} onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

/** "+1.2" or "−1.2", with a true minus sign. */
const signed = (v: number) => `${v >= 0 ? '+' : '\u2212'}${num(Math.abs(v), 1)}`;

const HUNT_ROW = SOURCE_ROWS.find((r) => r.id === 'fit-norm-hunt');
const HUNT_LINK = HUNT_ROW?.link ?? '';
const HUNT_CITATION = HUNT_ROW?.citation ?? '';

/**
 * How a VO2max is placed: the average for the same age and sex (HUNT 3),
 * the distance from it in METs, and the watch error when it came from a watch.
 */
function FitnessCard({ answers, color }: { answers: Answers; color: string }) {
  const source = fitnessSourceOf(answers);
  const age = typeof answers.age === 'number' ? answers.age : null;
  const sex = answers.sex === 'female' ? 'female' : 'male';
  const norm = age !== null ? fitnessNorm(age, sex) : null;
  const vo2 = typeof answers.vo2max === 'number' ? answers.vo2max : null;
  return (
    <View style={[styles.row, { borderColor: color }]}>
      {norm && age !== null ? (
        <Label variant="body">{t('sources.fitness.average', { age, sex: t(sex === 'female' ? 'sources.fitness.women' : 'sources.fitness.men'), mean: num(norm.mean, 1), sd: num(norm.sd, 1) })}</Label>
      ) : null}
      {source && vo2 !== null && age !== null ? (
        <Label variant="headline" color={color}>
          {t('sources.fitness.yours', { value: num(vo2), mets: signed(relativeMets(vo2, age, sex)) })}
        </Label>
      ) : null}
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.fitness.how1')}
      </Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.fitness.how2')}
      </Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.fitness.healthy')}
      </Label>
      <TextLink label={HUNT_CITATION} onPress={open(HUNT_LINK)} />
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.fitness.watch', { sd: num(WATCH_SD, 1) })}
      </Label>
      <TextLink label={t('sources.fitness.watchSource')} onPress={open(WATCH_LINK)} />
      <Label variant="caption" color={colors.textSecondary}>
        {t('sources.fitness.overlap')}
      </Label>
    </View>
  );
}

/** Evidence behind questions that are asked but feed no number. */
const OUTSIDE_ROWS = SOURCE_ROWS.filter((r) => ['mind', 'diet', 'vaping', 'cannabis'].includes(r.factor));

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { paddingHorizontal: space(3), paddingTop: space(2) },
  content: { padding: space(3), gap: space(3) },
  footer: { paddingHorizontal: space(3), paddingBottom: space(2) },
  row: { gap: space(0.5), padding: space(2), borderRadius: radius.control, borderWidth: 2, borderColor: colors.hairline },
});
