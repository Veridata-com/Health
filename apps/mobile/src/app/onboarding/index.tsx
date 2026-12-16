import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { Button, Card, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { colors, jobs, space } from '@/theme';

export default function WhatScreen() {
  return (
    <Screen footer={<Button label={t('common.continue')} job="primary" onPress={() => router.push('/onboarding/privacy')} />}>
      <OnboardingProgress step={1} />
      <View style={styles.hero}>
        <GameIcon name="hourglass" size={72} />
      </View>
      <Label variant="title">{t('onboarding.what.title')}</Label>
      <View style={{ gap: space(2) }}>
        <Label color={colors.textSecondary}>{t('onboarding.what.body1')}</Label>
        <Label color={colors.textSecondary}>{t('onboarding.what.body2')}</Label>
        <Label color={colors.textSecondary}>{t('onboarding.what.body3')}</Label>
      </View>
      <Card tint={jobs.drops.fill}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('onboarding.what.note')}
        </Label>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'flex-start', marginTop: space(1) },
});
