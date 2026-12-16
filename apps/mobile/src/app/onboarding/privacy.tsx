import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { Button, Card, IconTile, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { jobs, space } from '@/theme';

const ITEMS: StringKey[] = ['onboarding.privacy.item1', 'onboarding.privacy.item2', 'onboarding.privacy.item3', 'onboarding.privacy.item4'];

export default function PrivacyScreen() {
  return (
    <Screen footer={<Button label={t('common.continue')} job="primary" onPress={() => router.push('/onboarding/consent')} />}>
      <OnboardingProgress step={2} />
      <View style={styles.hero}>
        <IconTile name="shield" color={jobs.primary.fill} size={72} filled />
      </View>
      <Label variant="title">{t('onboarding.privacy.title')}</Label>
      <Card>
        {ITEMS.map((key) => (
          <View key={key} style={styles.row}>
            <IconTile name="check" color={jobs.primary.fill} size={32} />
            <Label style={{ flex: 1 }}>{t(key)}</Label>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'flex-start', marginTop: space(1) },
  row: { flexDirection: 'row', gap: space(1.5), alignItems: 'flex-start' },
});
