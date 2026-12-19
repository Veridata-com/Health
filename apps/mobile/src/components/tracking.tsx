/**
 * Pieces for Today, the check-in and Progress: a step bar, the week and
 * month grid, the trend chart and underline tabs.
 */
import { Canvas, Circle, DashPathEffect, Line, Path, Skia, vec } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Label } from '@/components/ui';
import { num } from '@/i18n';
import { bandOpacity, chapterGradient, colors, motion, radius, space, springs, withAlpha } from '@/theme';
import type { Habit } from '@/tracking/habits';

/**
 * Progress in steps: one block per step, filled in its color when done. The
 * newest block fills with a short spring so finishing a step registers.
 */
export function StepBar({ segments, height = 14 }: { segments: { key: string; color: string; done: boolean; current?: boolean }[]; height?: number }) {
  return (
    <View style={[styles.steps, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {segments.map((s) => (
        <StepBlock key={s.key} color={s.color} done={s.done} current={s.current ?? false} height={height} />
      ))}
    </View>
  );
}

function StepBlock({ color, done, current, height }: { color: string; done: boolean; current: boolean; height: number }) {
  const reduce = useReducedMotion();
  const fill = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    fill.value = reduce ? (done ? 1 : 0) : withSpring(done ? 1 : 0, springs.data);
  }, [done, reduce, fill]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={[styles.stepBlock, { backgroundColor: current ? withAlpha(color, 0.25) : colors.surface2 }]}>
      <Animated.View style={[styles.stepFill, { backgroundColor: color }, style]}>
        {height >= 8 ? <View style={[styles.stepStripe, { top: Math.round(height * 0.2), height: Math.max(2, Math.round(height * 0.24)), left: height / 2, right: height / 2 }]} /> : null}
      </Animated.View>
    </View>
  );
}

/** Two or more options as a rounded switch: a raised white thumb slides to the chosen one. */
export function Segmented<T extends string>({ options, value, onChange, color }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; color: string }) {
  const [width, setWidth] = useState(0);
  const slot = options.length ? width / options.length : 0;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(index * slot, springs.move);
  }, [index, slot, x]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={styles.segmented} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 8)} accessibilityRole="tablist">
      {slot > 0 ? <Animated.View style={[styles.segThumb, { width: slot }, line]} /> : null}
      {options.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          onPress={() => {
            Haptics.selectionAsync();
            onChange(o.value);
          }}
          style={styles.segItem}
        >
          <Label variant="caption" color={o.value === value ? color : colors.textTertiary} style={styles.segLabel}>
            {o.label.toLocaleUpperCase()}
          </Label>
        </Pressable>
      ))}
    </View>
  );
}

export type DayState = 'met' | 'logged' | 'none' | 'future';

/** Days as cells: full color on target, faint when logged but off target, empty when not logged. */
export function DayGrid({
  days,
  color,
  columns = 7,
  onPress,
  labels,
}: {
  days: { day: string; state: DayState; label: string }[];
  color: string;
  columns?: number;
  onPress?: (day: string) => void;
  labels?: string[];
}) {
  return (
    <View style={{ gap: 6 }}>
      {labels ? (
        <View style={styles.gridRow}>
          {labels.map((l, i) => (
            <View key={i} style={styles.gridCell}>
              <Label variant="micro" color={colors.textTertiary}>
                {l}
              </Label>
            </View>
          ))}
        </View>
      ) : null}
      {Array.from({ length: Math.ceil(days.length / columns) }, (_, r) => (
        <View key={r} style={styles.gridRow}>
          {days.slice(r * columns, r * columns + columns).map((d) => (
            <Pressable
              key={d.day}
              disabled={!onPress || d.state === 'future'}
              accessibilityRole="button"
              accessibilityLabel={d.label}
              onPress={() => onPress?.(d.day)}
              style={styles.gridCell}
            >
              <View
                style={[
                  styles.cell,
                  d.state === 'met' && { backgroundColor: color },
                  d.state === 'logged' && { backgroundColor: withAlpha(color, 0.3) },
                  d.state === 'none' && { backgroundColor: colors.surface2 },
                  d.state === 'future' && { borderWidth: 2, borderColor: colors.hairline },
                ]}
              />
            </Pressable>
          ))}
          {Array.from({ length: columns - days.slice(r * columns, r * columns + columns).length }, (_, i) => (
            <View key={`pad-${i}`} style={styles.gridCell} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** A trend line with its range band. Tap a point to pick it. */
export function TrendChart({
  points,
  color,
  width,
  height = 140,
  picked,
  onPick,
  zero = false,
}: {
  points: { key: string; p10: number; p50: number; p90: number }[];
  color: string;
  width: number;
  height?: number;
  picked: number | null;
  onPick: (i: number) => void;
  /** Draw a dashed line at zero. */
  zero?: boolean;
}) {
  const reduce = useReducedMotion();
  const geometry = useMemo(() => {
    const lo = Math.min(...points.map((p) => p.p10), zero ? 0 : Infinity);
    const hi = Math.max(...points.map((p) => p.p90), zero ? 0 : -Infinity);
    const pad = Math.max(0.1, (hi - lo) * 0.15);
    const min = lo - pad;
    const max = hi + pad;
    const x = (i: number) => (points.length <= 1 ? width / 2 : (i / (points.length - 1)) * (width - 16) + 8);
    const y = (v: number) => height - ((v - min) / (max - min)) * height;
    const band = Skia.PathBuilder.Make();
    const line = Skia.PathBuilder.Make();
    points.forEach((p, i) => (i === 0 ? band.moveTo(x(i), y(p.p90)) : band.lineTo(x(i), y(p.p90))));
    [...points].reverse().forEach((p, j) => band.lineTo(x(points.length - 1 - j), y(p.p10)));
    band.close();
    points.forEach((p, i) => (i === 0 ? line.moveTo(x(i), y(p.p50)) : line.lineTo(x(i), y(p.p50))));
    return { band: band.build(), line: line.build(), x, y, zeroY: y(0) };
  }, [points, width, height, zero]);
  const end = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    end.value = 0;
    end.value = withTiming(1, { duration: reduce ? 0 : motion.sceneMs * 2 });
  }, [geometry, reduce, end]);
  const pickedPoint = picked !== null ? points[picked] : undefined;

  return (
    <Pressable
      accessibilityRole="adjustable"
      onPress={(e) => {
        const px = e.nativeEvent.locationX;
        let best = 0;
        points.forEach((_, i) => {
          if (Math.abs(geometry.x(i) - px) < Math.abs(geometry.x(best) - px)) best = i;
        });
        onPick(best);
      }}
    >
      <Canvas style={{ width, height }}>
        {zero ? (
          <Line p1={vec(0, geometry.zeroY)} p2={vec(width, geometry.zeroY)} color={colors.textTertiary} strokeWidth={2} strokeCap="round">
            <DashPathEffect intervals={[2, 6]} />
          </Line>
        ) : null}
        <Path path={geometry.band} color={color} opacity={bandOpacity} />
        {pickedPoint && picked !== null ? (
          <Line p1={vec(geometry.x(picked), 2)} p2={vec(geometry.x(picked), height - 2)} color={withAlpha(colors.text, 0.25)} strokeWidth={2} strokeCap="round" />
        ) : null}
        <Path path={geometry.line} style="stroke" strokeWidth={4} strokeCap="round" strokeJoin="round" color={color} start={0} end={end} />
        {points.length <= 31
          ? points.map((p, i) => [
              <Circle key={`${p.key}-o`} cx={geometry.x(i)} cy={geometry.y(p.p50)} r={picked === i ? 7 : 4.5} color={color} />,
              <Circle key={`${p.key}-i`} cx={geometry.x(i)} cy={geometry.y(p.p50)} r={picked === i ? 3.5 : 2} color={colors.base} />,
            ])
          : null}
      </Canvas>
    </Pressable>
  );
}

/** A large number with its range, for headline numbers on Today and Progress. */
export function signed(value: number, digits = 1): string {
  const rounded = Number(value.toFixed(digits));
  return `${rounded >= 0 ? '+' : '−'}${num(Math.abs(rounded), digits)}`;
}

export function gradientFor(chapter: Habit['chapter']) {
  return chapterGradient(chapter);
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: 4 },
  stepBlock: { flex: 1, overflow: 'hidden', borderRadius: radius.pill },
  stepFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill },
  stepStripe: { position: 'absolute', borderRadius: radius.pill, backgroundColor: colors.highlight },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  segThumb: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: radius.pill, backgroundColor: colors.base, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.hairline },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: space(1.25) },
  segLabel: { letterSpacing: 1.2, fontWeight: '800' },
  gridRow: { flexDirection: 'row', gap: 6 },
  gridCell: { flex: 1, alignItems: 'center' },
  cell: { width: '100%', aspectRatio: 1, maxWidth: 40, borderRadius: radius.pill },
});
