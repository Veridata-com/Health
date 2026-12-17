/**
 * The first screen leads with the promise: your own number, shown as the
 * result card with the age and the biggest risk blurred. The questions are
 * what unblurs it.
 */
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { ResultShareCard } from '@/components/ResultShareCard';
import { Button, cardContentWidth, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { colors, radius, space } from '@/theme';

export default function WhatScreen() {
  const { width } = useWindowDimensions();
  const cardW = Math.min(cardContentWidth(width) + space(4), 320);
  return (
    <Screen footer={<Button label={t('onboarding.what.cta')} job="primary" onPress={() => router.push('/onboarding/privacy')} />}>
      <OnboardingProgress step={1} />
      <View style={{ gap: space(1) }}>
        <Label variant="title" style={{ textAlign: 'center' }}>
          {t('onboarding.what.title')}
        </Label>
        <Label variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
          {t('onboarding.what.sub')}
        </Label>
      </View>
      <View style={styles.cardWrap} accessibilityLabel={t('onboarding.what.cardLabel')}>
        <View style={styles.card}>
          <ResultShareCard data={{ hero: null, range: null, detailLabel: t('shareResult.biggestRisk'), detail: null }} width={cardW} height={cardW * 1.25} />
        </View>
      </View>
      <Label variant="caption" color={colors.textSecondary} style={{ textAlign: 'center' }}>
        {t('onboarding.what.note')}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardWrap: { alignItems: 'center' },
  card: { borderRadius: radius.card, overflow: 'hidden', borderWidth: 2, borderColor: colors.hairline, transform: [{ rotate: '-2deg' }] },
});
