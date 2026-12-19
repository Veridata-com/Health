/**
 * Pieces shared by the Plus page, the Plus tab and the screens that point
 * to Plus: the Free and Plus table, the Drops counter for the top bar and
 * the one-line nudge.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useRewardFlight } from '@/components/RewardFlight';
import type { Measurable } from '@/components/RewardFlight';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import { Label } from '@/components/ui';
import { num, t } from '@/i18n';
import type { RetentionState } from '@/retention/engine';
import { colors, jobs, radius, space, withAlpha } from '@/theme';
import { PLUS_FEATURES } from './features';
import type { PlanValue, PlusFeature } from './features';
import { openPaywall } from './paywall';
import { useDrops } from './useDrops';
import { usePlus } from './usePlus';

function Mark({ value, plus }: { value: PlanValue; plus: boolean }) {
  if (value === true) {
    return (
      <View accessible accessibilityLabel={t('plus.table.yes')} style={[styles.mark, { backgroundColor: plus ? jobs.plus.fill : jobs.primary.fill }]}>
        <Icon name="check" color={colors.base} size={14} stroke={3} />
      </View>
    );
  }
  if (value === false) {
    return (
      <View accessible accessibilityLabel={t('plus.table.no')} style={[styles.mark, { backgroundColor: colors.surface2 }]}>
        <GameIcon name="lock" size={14} />
      </View>
    );
  }
  return (
    <Label variant="micro" color={plus ? jobs.plus.text : colors.textSecondary} style={styles.limit}>
      {t(value)}
    </Label>
  );
}

/** Free against Plus, a row per feature, checks and locks. */
export function CompareTable({ rows = PLUS_FEATURES }: { rows?: PlusFeature[] }) {
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Label variant="micro" color={colors.textTertiary} style={styles.feature}>
          {t('plus.table.feature').toLocaleUpperCase()}
        </Label>
        <View style={styles.col}>
          <Label variant="micro" color={colors.textSecondary} style={styles.limit}>
            {t('plus.table.free').toLocaleUpperCase()}
          </Label>
        </View>
        <View style={[styles.col, styles.plusHead]}>
          <Label variant="micro" color={jobs.plus.on} style={styles.limit}>
            {t('plus.table.plus').toLocaleUpperCase()}
          </Label>
        </View>
      </View>
      {rows.map((f, i) => (
        <View key={f.id} style={[styles.row, i % 2 === 0 && styles.zebra]}>
          <Label variant="caption" style={styles.feature}>
            {t(f.label)}
          </Label>
          <View style={styles.col}>
            <Mark value={f.free} plus={false} />
          </View>
          <View style={[styles.col, styles.plusCol]}>
            <Mark value={f.plus} plus />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Drops in the top bar; opens the Drops page. */
export function DropsChip({ state }: { state: RetentionState }) {
  const { balance } = useDrops(state);
  const { setTarget, landed } = useRewardFlight();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const bump = useSharedValue(1);
  useEffect(() => {
    setTarget(ref.current as Measurable);
  }, [setTarget]);
  useEffect(() => {
    if (landed > 0) bump.value = withSequence(withTiming(1.25, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 300 }));
  }, [landed, bump]);
  const bumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  return (
    <Animated.View style={bumpStyle}>
    <View ref={ref} collapsable={false}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('plus.drops.label', { count: balance })}
      onPress={() => router.push('/drops' as Href)}
      hitSlop={6}
      style={styles.chip}
    >
      <GameIcon name="drop" size={22} />
      <Label variant="headline" color={jobs.drops.text} style={{ fontVariant: ['tabular-nums'] }}>
        {num(balance)}
      </Label>
    </Pressable>
    </View>
    </Animated.View>
  );
}

/** One short line pointing to Plus, for free users only; tapping it opens the Plus page. */
export function PlusNudge({ text, source, headline }: { text: string; source: string; headline?: string }) {
  const { isPlus, loading } = usePlus();
  if (isPlus || loading) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openPaywall({ source: `nudge:${source}`, headline: headline ?? text })}
      style={({ pressed }) => [styles.nudge, pressed && { opacity: 0.7 }]}
    >
      <GameIcon name="crown" size={18} />
      <Label variant="caption" color={jobs.plus.text} style={{ flex: 1 }}>
        {text}
      </Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: radius.inner, overflow: 'hidden', borderWidth: 2, borderColor: colors.hairline },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingLeft: space(1.5) },
  zebra: { backgroundColor: colors.surface1 },
  feature: { flex: 1, paddingVertical: space(1), paddingRight: space(1) },
  col: { width: 76, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingHorizontal: space(0.5) },
  plusCol: { backgroundColor: withAlpha(jobs.plus.fill, 0.08) },
  plusHead: { backgroundColor: jobs.plus.fill },
  mark: { width: 24, height: 24, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  limit: { textAlign: 'center', fontWeight: '800' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 44, paddingHorizontal: space(0.5) },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    paddingVertical: space(1),
    paddingHorizontal: space(1.5),
    borderRadius: radius.inner,
    backgroundColor: jobs.plus.tint,
  },
});
