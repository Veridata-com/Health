/**
 * The weekly check-in for substances: drinks and smoke-free days this week.
 * It feeds the alcohol and smoking ranks; the daily check-ins still feed the
 * estimate. Daily logs fill in the starting values.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { MissingAnswers } from '@/components/MissingAnswers';
import { CountGrid } from '@/components/pickers';
import { BigValue, DayStrip } from '@/components/quizInputs';
import { Button, Card, Label, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { useQuiz } from '@/quiz/store';
import { mondayOf, weekValue } from '@/ranks/engine';
import { chapterColors, chapterGradient, colors, space } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';

/** Most drinks the grid shows; more than that sits in the lowest step anyway. */
const MAX_DRINKS = 50;

export default function Weekly() {
  const { answers } = useQuiz();
  const { weeks, checkIns, today, saveWeek, loaded } = useTracking();
  const week = mondayOf(today);
  const drinker = answers.alcohol === 'current';
  const smoker = answers.smoking === 'current';
  const [drinks, setDrinks] = useState(() => weekValue('alcohol', week, weeks, checkIns) ?? (typeof answers.drinksPerWeek === 'number' ? Math.min(MAX_DRINKS, answers.drinksPerWeek) : 0));
  const [free, setFree] = useState(() => weekValue('smoking', week, weeks, checkIns) ?? 0);
  if (!loaded || (!drinker && !smoker)) return <MissingAnswers />;
  const gradient = chapterGradient('substances');

  const save = () => {
    saveWeek({ week, ...(drinker ? { drinks } : {}), ...(smoker ? { smokeFreeDays: free } : {}) });
    router.canGoBack() ? router.back() : router.replace('/ranks' as Href);
  };

  return (
    <Screen footer={<Button label={t('ranks.weekly.save')} job="primary" onPress={save} />}>
      <BackBar fallback="/ranks" />
      <View style={{ gap: space(1) }}>
        <Label variant="title">{t('ranks.weekly.title')}</Label>
        <Label variant="body" color={colors.textSecondary}>
          {t('ranks.weekly.help')}
        </Label>
      </View>
      {drinker ? (
        <Card style={{ gap: space(2) }}>
          <Label variant="headline">{t('ranks.weekly.drinks')}</Label>
          <BigValue text={num(drinks)} unit="" color={chapterColors.substances} />
          <CountGrid
            value={drinks}
            max={MAX_DRINKS}
            perRow={10}
            label={t('ranks.weekly.drinks')}
            valueText={num(drinks)}
            noneLabel={t('checkin.none')}
            gradient={gradient}
            onChange={setDrinks}
          />
        </Card>
      ) : null}
      {smoker ? (
        <Card style={{ gap: space(2) }}>
          <Label variant="headline">{t('ranks.weekly.smokeFree')}</Label>
          <DayStrip
            value={free}
            days={t('quiz.days.letters').split(' ')}
            noneLabel={t('quiz.days.none')}
            display={num(free)}
            unit=""
            gradient={gradient}
            label={t('ranks.weekly.smokeFree')}
            onChange={setFree}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
