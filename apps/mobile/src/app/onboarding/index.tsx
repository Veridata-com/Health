/**
 * The first screen is the cliff, so it gives before it asks: Nunio says
 * hello, the headline makes the promise, and the result card sits there
 * blurred until the questions are answered. One sand button, no sign-in,
 * no notification ask, no paywall.
 */
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { ResultShareCard } from '@/components/ResultShareCard';
import { Button, cardContentWidth, Label, Screen } from '@/components/ui';
import { NunioSays } from '@/components/NunioSays';
import { t } from '@/i18n';
import { brand, radius, space } from '@/theme';

export default function WhatScreen() {
  const { width } = useWindowDimensions();
  const cardW = Math.min(cardContentWidth(width) - space(6), 230);
  return (
    <Screen background={brand.night} footer={<Button label={t('onboarding.what.cta')} job="action" onPress={() => router.push('/onboarding/privacy')} />}>
      <StatusBar style="light" />
      <OnboardingProgress step={1} dark />
      <NunioSays line={t('onboarding.what.nunio')} pose="hello" width={170} dark />
      <View style={{ gap: space(1) }}>
        <Label variant="display" color="#ffffff" style={{ textAlign: 'center' }}>
          {t('onboarding.what.title')}
        </Label>
        <Label variant="body" color="rgba(255,255,255,0.72)" style={{ textAlign: 'center' }}>
          {t('onboarding.what.sub')}
        </Label>
      </View>
      <View style={styles.cardWrap} accessibilityLabel={t('onboarding.what.cardLabel')}>
        <View style={styles.card}>
          <ResultShareCard data={{ hero: null, range: null, detailLabel: t('shareResult.biggestRisk'), detail: null }} width={cardW} height={cardW * 1.25} />
        </View>
      </View>
      <Label variant="caption" color="rgba(255,255,255,0.6)" style={{ textAlign: 'center' }}>
        {t('onboarding.what.note')}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardWrap: { alignItems: 'center' },
  card: { borderRadius: radius.card, overflow: 'hidden', borderWidth: 3, borderColor: brand.sand, transform: [{ rotate: '-3deg' }] },
});
