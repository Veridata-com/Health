/**
 * The bar across the top of every main tab, as in a game: streak, points,
 * years and Drops, evenly spread, each opening its own page. Points are
 * shown short (1.2k) so the four fit a narrow phone; settings live on the
 * You tab. The years counter is always there: years added since the
 * start, blurred for free users.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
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
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -space(0.75) },
});
