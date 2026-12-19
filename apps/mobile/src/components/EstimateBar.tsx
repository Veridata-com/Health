/**
 * Live estimate during the quiz: the current median and its 10 to 90
 * percentile band. After each answer the center slides and the band
 * narrows; a chip shows how far the median moved.
 */
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { Percentiles } from '@vitalic/engine';
import { num, t } from '@/i18n';
import { bandOpacity, colors, motion, radius, space } from '@/theme';
import { Label } from './ui';

const DOMAIN = { min: 40, max: 110 };
const pct = (v: number) => Math.max(0, Math.min(100, ((v - DOMAIN.min) / (DOMAIN.max - DOMAIN.min)) * 100));

export function EstimateBar({ estimate, color }: { estimate: Percentiles | null; color: string }) {
  const reduce = useReducedMotion();
  const left = useSharedValue(0);
  const width = useSharedValue(100);
  const mid = useSharedValue(50);
  const chipOpacity = useSharedValue(0);
  const previous = useRef<number | null>(null);
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    if (!estimate) return;
    const spring = (v: number) =>
      reduce ? v : withSpring(v, { damping: motion.dataSpring.damping, stiffness: motion.dataSpring.stiffness });
    left.value = spring(pct(estimate.p10));
    width.value = spring(pct(estimate.p90) - pct(estimate.p10));
    mid.value = spring(pct(estimate.p50));
    if (previous.current !== null) {
      const d = estimate.p50 - previous.current;
      if (Math.abs(d) >= 0.05) {
        setDelta(d);
        chipOpacity.value = 1;
        chipOpacity.value = withTiming(0, { duration: reduce ? 0 : 1600 });
      }
    }
    previous.current = estimate.p50;
  }, [estimate, reduce, left, width, mid, chipOpacity]);

  const bandStyle = useAnimatedStyle(() => ({ left: `${left.value}%`, width: `${width.value}%` }));
  const midStyle = useAnimatedStyle(() => ({ left: `${mid.value}%` }));
  const chipStyle = useAnimatedStyle(() => ({ opacity: chipOpacity.value }));

  if (!estimate) {
    return (
      <View style={styles.wrap}>
        <Label variant="caption" color={colors.textTertiary}>
          {t('quiz.estimateWaiting')}
        </Label>
      </View>
    );
  }

  const rounded = Math.round(estimate.p50);
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`${t('quiz.estimateLabel')} ${rounded}. ${t('quiz.estimateRange', { low: num(estimate.p10, 1), high: num(estimate.p90, 1) })}`}
    >
      <View style={styles.row}>
        <Label variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
          {t('quiz.estimateLabel')}
        </Label>
        <Animated.View style={chipStyle}>
          {delta !== null ? (
            <Label variant="caption" color={color} style={{ fontWeight: '800' }}>
              {t('quiz.change', { sign: delta > 0 ? '+' : '−', value: num(Math.abs(delta), 1) })}
            </Label>
          ) : null}
        </Animated.View>
        <Label variant="headline" color={color}>{`~${rounded}`}</Label>
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.band, { backgroundColor: color }, bandStyle]} />
        <Animated.View style={[styles.mid, { backgroundColor: color }, midStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space(1), paddingVertical: space(1) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  track: { height: 12, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, opacity: bandOpacity * 1.6, borderRadius: radius.pill },
  mid: { position: 'absolute', top: 0, bottom: 0, width: 12, marginLeft: -6, borderRadius: radius.pill },
});
