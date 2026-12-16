/**
 * The bar across the top of every main tab, as in a game: streak, points
 * and the other counters, each opening its own page; Drops sit after the
 * years, and workstreams add counters through `extra`. The years counter is
 * always there: years added since the start, blurred for free users.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { LevelChip, StreakChip } from '@/components/retention';
import { Card, Label } from '@/components/ui';
import { num, t } from '@/i18n';
import { DropsChip } from '@/plus/components';
import { setDevEntitlement } from '@/plus/entitlementSource';
import { usePlus } from '@/plus/usePlus';
import type { RetentionState } from '@/retention/engine';
import { colors, jobs, space } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';
import { earnedSoFar, Years } from '@/years';

/** Before the first snapshot nothing has been added yet: the model's gain is exactly zero. */
const NONE = { p10: 0, p50: 0, p90: 0 };

export function TopBar({ state, extra }: { state: RetentionState | null; extra?: ReactNode }) {
  const { snapshots } = useTracking();
  const { isPlus } = usePlus();
  const [explain, setExplain] = useState(false);
  const earned = earnedSoFar(snapshots) ?? NONE;
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {/* The counters scroll sideways on narrow phones; settings stays pinned on the right. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.counters} contentContainerStyle={styles.countersRow}>
          {state ? <StreakChip state={state} onPress={() => router.navigate('/quests' as Href)} /> : null}
          {state ? <LevelChip state={state} onPress={() => router.push('/milestones' as Href)} /> : null}
          {state ? (
            <Years
              value={earned}
              source="topbar"
              headline={t('years.headline.earned')}
              onPress={() => setExplain((e) => !e)}
              // Dev builds: hold the counter to switch Plus on or off.
              onLongPress={__DEV__ ? () => setDevEntitlement(!isPlus) : undefined}
            />
          ) : null}
          {state ? <DropsChip state={state} /> : null}
          {extra}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} hitSlop={8} onPress={() => router.push('/settings' as Href)} style={styles.iconButton}>
          <Icon name="settings" color={colors.textTertiary} size={24} stroke={2.4} />
        </Pressable>
      </View>
      {isPlus && explain ? (
        <Card tint={jobs.plus.fill}>
          <Label variant="headline" color={jobs.plus.text}>
            {t('years.topbarTitle')}
          </Label>
          <Label variant="caption" color={colors.textSecondary}>
            {`${t('years.topbarBody')} ${t('years.topbarRange', { low: num(Number(earned.p10.toFixed(1)) || 0, 1), high: num(Number(earned.p90.toFixed(1)) || 0, 1) })}`}
          </Label>
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space(1) },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space(0.25), marginHorizontal: -space(0.75) },
  counters: { flex: 1 },
  countersRow: { flexDirection: 'row', alignItems: 'center', gap: space(0.25) },
  iconButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
});
