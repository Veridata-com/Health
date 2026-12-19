/**
 * A back button over a screen opened from a tab, so a deep link that lands
 * there still has a way home.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { t } from '@/i18n';
import { colors, space } from '@/theme';

export function BackBar({ fallback = '/results' }: { fallback?: string }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace(fallback as Href));
  return (
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} onPress={back} style={styles.button}>
        <Icon name="back" color={colors.textSecondary} size={26} stroke={2.6} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', marginHorizontal: -space(1.5), marginBottom: -space(2) },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
