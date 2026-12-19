/**
 * Back, in plain text, over a screen opened from a tab, so a deep link that lands
 * there still has a way home.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Label } from '@/components/ui';
import { t } from '@/i18n';
import { colors, space } from '@/theme';

export function BackBar({ fallback = '/results' }: { fallback?: string }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace(fallback as Href));
  return (
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} onPress={back} style={styles.button}>
        <Label variant="body" color={colors.text} style={styles.label}>
          {t('common.back')}
        </Label>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', marginHorizontal: -space(1.5), marginBottom: -space(2) },
  button: { minHeight: 44, paddingHorizontal: space(1.5), justifyContent: 'center' },
  label: { fontWeight: '800', textDecorationLine: 'underline' },
});
