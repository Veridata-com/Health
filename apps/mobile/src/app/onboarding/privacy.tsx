import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import type { GameIconName } from '@/components/GameIcon';
import { IntroRow } from '@/components/IntroRow';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { Button, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { space } from '@/theme';

const ITEMS: [GameIconName, StringKey][] = [
  ['mask', 'onboarding.privacy.item1'],
  ['phone', 'onboarding.privacy.item2'],
  ['padlock', 'onboarding.privacy.item3'],
  ['bin', 'onboarding.privacy.item4'],
];

export default function PrivacyScreen() {
  return (
    <Screen footer={<Button label={t('common.continue')} job="primary" onPress={() => router.push('/onboarding/consent')} />}>
      <OnboardingProgress step={2} />
      <View style={styles.hero}>
        <GameIcon name="shield" size={112} />
      </View>
      <Label variant="title" style={{ textAlign: 'center' }}>
        {t('onboarding.privacy.title')}
      </Label>
      <View style={styles.rows}>
        {ITEMS.map(([icon, key]) => (
          <IntroRow key={key} icon={icon} text={t(key)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: space(1) },
  rows: { gap: space(2), marginVertical: space(1) },
});
