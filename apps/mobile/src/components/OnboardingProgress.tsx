import { StyleSheet, View } from 'react-native';
import { Label, Meter } from '@/components/ui';
import { t } from '@/i18n';
import { brand, colors, jobs, space } from '@/theme';

/** The three onboarding steps as a lesson bar, with the step read out. On night it fills in sand. */
export function OnboardingProgress({ step, dark = false }: { step: number; dark?: boolean }) {
  const total = 3;
  return (
    <View style={styles.progress} accessibilityLabel={t('onboarding.progress', { step, total })}>
      <View style={{ flex: 1 }}>
        <Meter value={step / total} color={jobs.action.fill} track={dark ? brand.nightSurface : colors.surface2} />
      </View>
      <Label variant="caption" color={dark ? 'rgba(255,255,255,0.6)' : colors.textTertiary} style={{ fontWeight: '800' }}>
        {`${step}/${total}`}
      </Label>
    </View>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
});
