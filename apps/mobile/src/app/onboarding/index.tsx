import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { IntroRow } from '@/components/IntroRow';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { Button, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { colors, space } from '@/theme';

export default function WhatScreen() {
  return (
    <Screen footer={<Button label={t('common.continue')} job="primary" onPress={() => router.push('/onboarding/privacy')} />}>
      <OnboardingProgress step={1} />
      <View style={styles.hero}>
        <GameIcon name="hourglass" size={112} />
      </View>
      <Label variant="title" style={{ textAlign: 'center' }}>
        {t('onboarding.what.title')}
      </Label>
      <View style={styles.rows}>
        <IntroRow icon="stopwatch" text={t('onboarding.what.row1')} />
        <IntroRow icon="target" text={t('onboarding.what.row2')} />
        <IntroRow icon="gradcap" text={t('onboarding.what.row3')} />
      </View>
      <Label variant="caption" color={colors.textSecondary} style={{ textAlign: 'center' }}>
        {t('onboarding.what.note')}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: space(1) },
  rows: { gap: space(2), marginVertical: space(1) },
});
