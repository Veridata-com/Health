/**
 * The diet variety check on the results screen: whether your diet probably
 * covers the food groups, a tip for each group it misses, and the variety
 * tasks that go with them. It stands beside the estimate, not in it.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { CARE_ITEMS } from '@/brand/careItems';
import type { CareItem } from '@/brand/careItems';
import { Button, Card, Eyebrow, Label, TextLink } from '@/components/ui';
import { TRACKING } from '@/features';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { dietVariety } from '@/quiz/variety';
import type { DietGap } from '@/quiz/variety';
import { useQuiz } from '@/quiz/store';
import { provenGroups } from '@/ranks/engine';
import { chapterColors, colors, radius, space, withAlpha } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';

/** The picture beside each tip. */
const ITEM: Record<DietGap, CareItem> = {
  fruitVeg: 'apple',
  wholeGrains: 'grain',
  nuts: 'nut',
  legumes: 'bean',
  fish: 'fish',
  dairy: 'milk',
  b12: 'pill',
};

/** Tips shown at most; the rest are in the variety tasks. */
const MAX_TIPS = 3;

export function DietVarietyCard() {
  const { answers } = useQuiz();
  const { ticks } = useTracking();
  const color = chapterColors.food;
  const variety = dietVariety(answers, provenGroups(ticks));
  const ask = () => router.push({ pathname: '/quiz', params: { focus: 'diet' } } as unknown as Href);
  const why = () => router.push({ pathname: '/sources', params: { focus: 'outside' } } as Href);

  return (
    <Card style={{ gap: space(1.5) }}>
      <Eyebrow label={t('diet.eyebrow')} color={color} />
      <Label variant="headline" style={styles.title}>
        {variety ? t(`diet.verdict.${variety.verdict}` as StringKey) : t('diet.title')}
      </Label>
      {variety ? (
        <>
          <Label variant="body" color={colors.textSecondary}>
            {t('diet.covered', { covered: num(variety.covered), checked: num(variety.checked), diet: t(`diet.type.${variety.diet}` as StringKey) })}
          </Label>
          {variety.gaps.slice(0, MAX_TIPS).map((g) => (
            <View key={g} style={[styles.tip, { backgroundColor: withAlpha(color, 0.08) }]}>
              <SvgXml xml={CARE_ITEMS[ITEM[g]]} width={36} height={36} />
              <Label variant="body" style={{ flex: 1 }}>
                {t(`diet.tips.${g === 'b12' && variety.diet === 'vegan' ? 'b12Vegan' : g}` as StringKey)}
              </Label>
            </View>
          ))}
          {variety.gaps.length === 0 ? <Label variant="body">{t('diet.keepItUp')}</Label> : null}
          {TRACKING && variety.gaps.some((g) => g !== 'fruitVeg') ? (
            <Button label={t('diet.tasks')} variant="outline" onPress={() => router.push({ pathname: '/rank/[id]', params: { id: 'diet' } } as unknown as Href)} />
          ) : null}
          <TextLink label={t('diet.update')} onPress={ask} />
        </>
      ) : (
        <>
          <Label variant="body" color={colors.textSecondary}>
            {t('diet.ask')}
          </Label>
          <Button label={t('diet.askButton')} onPress={ask} />
        </>
      )}
      <Pressable accessibilityRole="link" accessibilityLabel={`${t('quiz.outside.diet')} ${t('quiz.outside.why')}`} onPress={why} style={styles.outside}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('quiz.outside.diet')}
        </Label>
        <Label variant="caption" color={colors.text} style={{ fontWeight: '800', textDecorationLine: 'underline' }}>
          {t('quiz.outside.why')}
        </Label>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 21, lineHeight: 27 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: space(1.25), padding: space(1.25), borderRadius: radius.inner },
  outside: { gap: 2 },
});
