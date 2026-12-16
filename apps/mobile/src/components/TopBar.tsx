/**
 * The bar across the top of every main tab, as in a game: streak, points
 * and the other counters, each opening its own page. Workstreams add their
 * counters (Drops, years gained) through `extra`.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { LevelChip, StreakChip } from '@/components/retention';
import { t } from '@/i18n';
import type { RetentionState } from '@/retention/engine';
import { colors, space } from '@/theme';

export function TopBar({ state, extra }: { state: RetentionState | null; extra?: ReactNode }) {
  return (
    <View style={styles.bar}>
      {state ? <StreakChip state={state} onPress={() => router.navigate('/progress' as Href)} /> : null}
      {state ? <LevelChip state={state} onPress={() => router.push('/milestones' as Href)} /> : null}
      {extra}
      <View style={{ flex: 1 }} />
      <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} hitSlop={8} onPress={() => router.push('/settings' as Href)} style={styles.iconButton}>
        <Icon name="settings" color={colors.textTertiary} size={24} stroke={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space(0.5), marginHorizontal: -space(0.75) },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
