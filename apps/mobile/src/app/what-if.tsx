/**
 * What-if: change each habit and watch the estimate follow. While a slider
 * moves, a shorter run keeps up; on release the full 2,000 runs settle it.
 */
import { MissingAnswers } from '@/components/MissingAnswers';
import type { FactorInput, ModelResult } from '@vitalic/engine';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { SurvivalChart } from '@/components/charts';
import { ChartCard } from '@/components/ChartCard';
import { ChoiceList, Slider } from '@/components/inputs';
import { Gate } from '@/components/journey';
import { factorColor, Legend, Sourced } from '@/components/parts';
import { QuestBanner } from '@/components/QuestBanner';
import { BackBar } from '@/components/BackBar';
import { Button, Card, cardContentWidth, Label, Screen, TextLink } from '@/components/ui';
import { num, t } from '@/i18n';
import { FULL_RUNS, isCountry, LIVE_RUNS, resultsFor, whatIf } from '@/model/run';
import { VO2_MAX, VO2_MIN } from '@/quiz/fitness';
import { alcoholLevel, bmiOf, fitnessInput, fitnessSourceOf, GRAMS_PER_DRINK, IPAQ, metMinutesOf } from '@/quiz/profile';
import type { Answers } from '@/quiz/definition';
import { useQuiz } from '@/quiz/store';
import { chapterColors, colors, jobs, space } from '@/theme';
import { kgToPounds } from '@/units';
import { useUnits } from '@/units/UnitsProvider';
import { useMarkVisit } from '@/retention/useRetention';
import { openPaywall } from '@/plus/paywall';
import { usePlus } from '@/plus/usePlus';
import { Years } from '@/years';

interface Draft {
  smoking: string | null;
  weight: number | null;
  moderateMinutes: number | null;
  fruitVeg: string | null;
  drinks: number | null;
  vo2max: number | null;
}

function overridesOf(d: Draft, heightCm: number | null, answers: Answers): Record<string, FactorInput> {
  const o: Record<string, FactorInput> = {};
  if (d.smoking && d.smoking !== answers.smoking) {
    // Stopping now follows the same decay curve as the lever.
    o.smoking = d.smoking === 'former' ? { kind: 'former', level: 'never', formerLevel: 'current', yearsSince: 0 } : { kind: 'level', level: d.smoking };
  }
  if (d.fruitVeg) o.fruitVeg = { kind: 'level', level: d.fruitVeg };
  if (d.drinks !== null) o.alcohol = { kind: 'level', level: alcoholLevel((d.drinks * GRAMS_PER_DRINK) / 7) };
  if (d.weight !== null && heightCm) o.bmi = { kind: 'measured', value: d.weight / (heightCm / 100) ** 2, sd: 0 };
  if (d.moderateMinutes !== null) o.physicalActivity = { kind: 'measured', value: d.moderateMinutes * IPAQ.moderate, sd: 0 };
  const fitness = d.vo2max !== null ? fitnessInput(answers, d.vo2max) : null;
  if (fitness) o.fitness = fitness;
  return o;
}

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function WhatIfRoute() {
  return (
    <Gate feature="whatIf">
      <WhatIf />
    </Gate>
  );
}

function WhatIf() {
  useMarkVisit('whatIf');
  const { answers, loaded } = useQuiz();
  const { units } = useUnits();
  const { width } = useWindowDimensions();
  const { isPlus } = usePlus();
  const base = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const height = typeof answers.height === 'number' ? answers.height : null;
  const met = metMinutesOf(answers);
  // With a fitness value, exercise counts through fitness, so fitness is the one to move.
  const fitnessKnown = fitnessSourceOf(answers) !== null;
  const [draft, setDraft] = useState<Draft>(() => ({
    smoking: typeof answers.smoking === 'string' && answers.smoking !== 'unsure' ? answers.smoking : null,
    weight: typeof answers.weight === 'number' ? answers.weight : null,
    moderateMinutes: met === null ? null : Math.round(met / IPAQ.moderate / 10) * 10,
    fruitVeg: typeof answers.fruitVeg === 'string' && answers.fruitVeg !== 'unsure' ? answers.fruitVeg : null,
    drinks: answers.alcohol === 'current' && typeof answers.drinksPerWeek === 'number' ? answers.drinksPerWeek : null,
    vo2max: fitnessKnown ? (answers.vo2max as number) : null,
  }));
  const [runs, setRuns] = useState(FULL_RUNS);
  const result: ModelResult | null = useMemo(() => whatIf(answers, overridesOf(draft, height, answers), runs), [answers, draft, height, runs]);

  if (!base || !result || !isCountry(answers.country)) {
    return (
      <MissingAnswers />
    );
  }

  const country = answers.country;
  const accent = chapterColors.you;
  const le = result.lifeExpectancy;
  // A difference of two medians, not a paired gain, so it has no range of its own.
  const diff = le.p50 - base.result.lifeExpectancy.p50;
  const shown = isPlus ? le : base.result.lifeExpectancy;
  const update = (patch: Partial<Draft>, live: boolean) => {
    setRuns(live ? LIVE_RUNS : FULL_RUNS);
    setDraft((d) => ({ ...d, ...patch }));
  };
  const bmi = draft.weight !== null && height ? draft.weight / (height / 100) ** 2 : bmiOf(answers);
  const weightText = (kg: number) =>
    units === 'imperial'
      ? t('whatIf.weightLb', { lb: num(kgToPounds(kg)), bmi: num(bmi ?? 0, 1) })
      : t('whatIf.weight', { kg: num(kg), bmi: num(bmi ?? 0, 1) });

  return (
    <Screen
      footer={
        isPlus ? (
          <TextLink center label={t('common.back')} onPress={() => router.back()} />
        ) : (
          <Button label={t('plus.tab.cta')} onPress={() => openPaywall({ source: 'whatIf', headline: t('years.headline.whatIf') })} />
        )
      }
    >
      <BackBar />
      <QuestBanner />
      <Label variant="title">{t('whatIf.title')}</Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('results.doctor')}
      </Label>
      <Card tint={jobs.plus.fill}>
        {/* Free users see their estimate as it is now: the changed one would give the gain away. */}
        <Sourced focus="method" label={`${t(isPlus ? 'results.label' : 'home.estimateTitle')} ${t('results.hero', { value: num(shown.p50) })}`}>
          <View style={{ flex: 1, gap: space(0.5) }}>
            <Label variant="display" color={accent}>
              {t('results.hero', { value: num(shown.p50) })}
            </Label>
            <Label variant="body" color={colors.textSecondary}>
              {t(isPlus ? 'results.labelAfter' : 'home.estimateTitle')}
            </Label>
            <Label variant="body">{t('results.range', { low: num(shown.p10, 1), high: num(shown.p90, 1) })}</Label>
          </View>
        </Sourced>
        <Years value={{ p10: diff, p50: diff, p90: diff }} source="whatIf" headline={t('years.headline.whatIf')} size="inline" label={t('whatIf.changeLabel')} hint />
      </Card>

      <ChartCard title={t('results.survivalTitle')} focus="method">
        <Legend color={accent} after />
        <SurvivalChart
          you={base.result.survival}
          after={result.survival}
          average={base.result.survival}
          color={accent}
          // Green where the change adds years, red where it takes them away.
          gainColor={diff >= 0 ? jobs.primary.fill : jobs.risk.fill}
          width={cardContentWidth(width)}
        />
      </ChartCard>

      {draft.smoking !== null ? (
        <ChartCard title={t('factors.smoking.name')} focus="smoking">
          <ChoiceList
            color={factorColor(country, 'smoking')}
            selected={draft.smoking}
            onSelect={(v) => update({ smoking: v }, false)}
            options={(answers.smoking === 'never' ? ['never', 'current'] : ['former', 'current']).map((v) => ({ value: v, label: t(`factors.smoking.${v}` as 'factors.smoking.never') }))}
          />
        </ChartCard>
      ) : null}

      {draft.weight !== null && height ? (
        <ChartCard title={t('factors.bmi.name')} focus="bmi">
          <Label variant="body">{weightText(draft.weight)}</Label>
          <Slider
            value={draft.weight}
            min={40}
            max={180}
            step={1}
            color={factorColor(country, 'bmi')}
            label={t('factors.bmi.name')}
            valueText={weightText(draft.weight)}
            onChange={(v) => update({ weight: v }, true)}
            onRelease={(v) => update({ weight: v }, false)}
          />
        </ChartCard>
      ) : null}

      {draft.vo2max !== null ? (
        <ChartCard title={t('factors.fitness.name')} focus="fitness">
          <Label variant="body">{t('whatIf.vo2', { value: num(draft.vo2max) })}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('whatIf.vo2Help')}
          </Label>
          <Slider
            value={draft.vo2max}
            min={VO2_MIN}
            max={VO2_MAX}
            step={1}
            color={factorColor(country, 'fitness')}
            label={t('factors.fitness.name')}
            valueText={t('whatIf.vo2', { value: num(draft.vo2max) })}
            onChange={(v) => update({ vo2max: v }, true)}
            onRelease={(v) => update({ vo2max: v }, false)}
          />
        </ChartCard>
      ) : null}

      {draft.moderateMinutes !== null && !fitnessKnown ? (
        <ChartCard title={t('factors.physicalActivity.name')} focus="physicalActivity">
          <Label variant="body">{t('whatIf.minutes', { minutes: num(draft.moderateMinutes) })}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('whatIf.minutesHelp')}
          </Label>
          <Slider
            value={draft.moderateMinutes}
            min={0}
            max={1200}
            step={10}
            color={factorColor(country, 'physicalActivity')}
            label={t('factors.physicalActivity.name')}
            valueText={t('whatIf.minutes', { minutes: num(draft.moderateMinutes) })}
            onChange={(v) => update({ moderateMinutes: v }, true)}
            onRelease={(v) => update({ moderateMinutes: v }, false)}
          />
        </ChartCard>
      ) : null}

      {draft.fruitVeg !== null ? (
        <ChartCard title={t('factors.fruitVeg.name')} focus="fruitVeg">
          <ChoiceList
            color={factorColor(country, 'fruitVeg')}
            selected={draft.fruitVeg}
            onSelect={(v) => update({ fruitVeg: v }, false)}
            options={[
              { value: '0', label: t('quiz.fruitVeg.none') },
              { value: '1-4', label: t('quiz.fruitVeg.some') },
              { value: '>=5', label: t('quiz.fruitVeg.five') },
            ]}
          />
        </ChartCard>
      ) : null}

      {draft.drinks !== null ? (
        <ChartCard title={t('factors.alcohol.name')} focus="alcohol">
          <Label variant="body">{t('whatIf.drinks', { drinks: num(draft.drinks) })}</Label>
          <Slider
            value={draft.drinks}
            min={0}
            max={70}
            step={1}
            color={factorColor(country, 'alcohol')}
            label={t('factors.alcohol.name')}
            valueText={t('whatIf.drinks', { drinks: num(draft.drinks) })}
            onChange={(v) => update({ drinks: v }, true)}
            onRelease={(v) => update({ drinks: v }, false)}
          />
        </ChartCard>
      ) : null}

      <Label variant="caption" color={colors.textSecondary}>
        {t('whatIf.unsureNote')}
      </Label>
      <Label variant="caption" color={colors.textSecondary}>
        {`${t('results.disclaimer1')} ${t('results.disclaimer2')} ${t('results.doctor')}`}
      </Label>
    </Screen>
  );
}
