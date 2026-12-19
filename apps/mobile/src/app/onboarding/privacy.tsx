import { router } from 'expo-router';
import { Nunio } from '@/components/Nunio';
import { StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import type { GameIconName } from '@/components/GameIcon';
import { IntroRow } from '@/components/IntroRow';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { Button, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { colors, space } from '@/theme';

const ITEMS: [GameIconName, StringKey][] = [
  ['nobot', 'onboarding.privacy.noAi'],
  ['padlock', 'onboarding.privacy.item1'],
  ['bin', 'onboarding.privacy.item2'],
];

export default function PrivacyScreen() {
  return (
    <Screen footer={<Button label={t('common.continue')} job="action" onPress={() => router.push('/onboarding/consent')} />}>
      <OnboardingProgress step={2} />
      <View style={styles.hero}>
        <Nunio pose="hiding" width={170} label={t('onboarding.privacy.nunioLabel')} />
      </View>
      <Label variant="title" style={{ textAlign: 'center' }}>
        {t('onboarding.privacy.title')}
      </Label>
      <View style={styles.rows}>
        {ITEMS.map(([icon, key]) => (
          <IntroRow key={key} icon={icon} text={t(key)} />
        ))}
      </View>
      <Label variant="caption" color={colors.textSecondary} style={{ textAlign: 'center' }}>
        {t('onboarding.privacy.note')}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: space(1) },
  rows: { gap: space(2), marginVertical: space(1) },
});
