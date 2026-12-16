import { StyleSheet, View } from 'react-native';
import { Label, Meter } from '@/components/ui';
import { t } from '@/i18n';
import { colors, jobs, space } from '@/theme';

/** The three onboarding steps as a lesson bar, with the step read out. */
export function OnboardingProgress({ step }: { step: number }) {
  const total = 3;
  return (
    <View style={styles.progress} accessibilityLabel={t('onboarding.progress', { step, total })}>
      <View style={{ flex: 1 }}>
        <Meter value={step / total} color={jobs.primary.fill} />
      </View>
      <Label variant="caption" color={colors.textTertiary} style={{ fontWeight: '800' }}>
        {`${step}/${total}`}
      </Label>
    </View>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
});
