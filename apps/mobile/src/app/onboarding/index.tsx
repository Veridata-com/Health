import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { chapterColors, colors, space } from '@/theme';

export default function WhatScreen() {
  return (
    <Screen chapter="you" footer={<Button label={t('common.continue')} gradient={[chapterColors.you, chapterColors.sleep]} onPress={() => router.push('/onboarding/privacy')} />}>
      <Label variant="caption" color={colors.textTertiary}>
        {t('onboarding.progress', { step: 1, total: 3 })}
      </Label>
      <Label variant="title">{t('onboarding.what.title')}</Label>
      <View style={{ gap: space(2) }}>
        <Label>{t('onboarding.what.body1')}</Label>
        <Label>{t('onboarding.what.body2')}</Label>
        <Label>{t('onboarding.what.body3')}</Label>
      </View>
      <Card>
        <Label variant="caption" color={colors.textSecondary}>
          {t('onboarding.what.note')}
        </Label>
      </Card>
    </Screen>
  );
}
