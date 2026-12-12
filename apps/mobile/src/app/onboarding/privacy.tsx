import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { chapterColors, colors, space } from '@/theme';

const ITEMS: StringKey[] = ['onboarding.privacy.item1', 'onboarding.privacy.item2', 'onboarding.privacy.item3', 'onboarding.privacy.item4'];

export default function PrivacyScreen() {
  return (
    <Screen chapter="you" corner="mind" footer={<Button label={t('common.continue')} gradient={[chapterColors.you, chapterColors.sleep]} onPress={() => router.push('/onboarding/consent')} />}>
      <Label variant="caption" color={colors.textTertiary}>
        {t('onboarding.progress', { step: 2, total: 3 })}
      </Label>
      <Label variant="title">{t('onboarding.privacy.title')}</Label>
      <Card>
        {ITEMS.map((key) => (
          <View key={key} style={{ flexDirection: 'row', gap: space(1.5) }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: chapterColors.you, marginTop: 10 }} />
            <Label style={{ flex: 1 }}>{t(key)}</Label>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
