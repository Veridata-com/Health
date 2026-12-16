/**
 * Pickers without plus and minus buttons. The ruler is a tape you drag
 * sideways for amounts with fine steps; it keeps moving a little after a
 * flick and settles on a step. The count grid is a row of squares you tap
 * for small counts. Both work with screen readers and arrow keys.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors, space, springs, withAlpha, radius } from '@/theme';
import { adjustable, clampStep } from './adjust';
import { Label } from './ui';

type Gradient = readonly [string, string];

const RULER_HEIGHT = 84;
/** Friction per 16 ms frame after a flick. */
const FRICTION = 0.94;

/** Steps between labelled ticks: the smallest of these that leaves room for a label. */
const MAJOR_CANDIDATES = [1, 2, 4, 5, 10, 12, 20, 25, 50, 100];

function majorEvery(px: number, override?: number): number {
  if (override) return override;
  return MAJOR_CANDIDATES.find((k) => k * px >= 56) ?? 100;
}

/**
 * A ruler for amounts. Drag or flick it sideways; the line in the middle
 * marks the value. Labels sit on round values.
 */
export function Ruler({
  value,
  min,
  max,
  step,
  label,
  valueText,
  format,
  gradient,
  major,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  /** What the value is, for screen readers. */
  label: string;
  /** The value with its unit, for screen readers. */
  valueText: string;
  /** Text for a labelled tick. */
  format: (v: number) => string;
  gradient: Gradient;
  /** Steps between labelled ticks, when the default spacing reads badly (12 for inches). */
  major?: number;
  onChange: (v: number) => void;
}) {
  const steps = Math.max(1, Math.round((max - min) / step));
  const px = steps <= 40 ? 18 : 10;
  const every = majorEvery(px, major);
  const indexOf = (v: number) => Math.max(0, Math.min(steps, Math.round((v - min) / step)));
  const valueAt = (i: number) => Number((min + i * step).toFixed(6));

  const [width, setWidth] = useState(0);
  const pos = useRef(indexOf(value));
  const offset = useSharedValue(indexOf(value));
  const last = useRef(value);
  const dragging = useRef(false);
  const drag = useRef({ x: 0, from: 0, lastX: 0, lastT: 0, v: 0 });
  const frame = useRef<number | null>(null);

  const stopMomentum = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };
  useEffect(() => stopMomentum, []);

  // A value set from outside, such as a prefill, moves the tape there.
  useEffect(() => {
    if (dragging.current || frame.current !== null) return;
    const i = indexOf(value);
    last.current = value;
    if (Math.round(pos.current) !== i) {
      pos.current = i;
      offset.value = withSpring(i, springs.move);
    }
  }, [value]);

  const emit = (p: number) => {
    const v = valueAt(Math.round(p));
    if (v !== last.current) {
      last.current = v;
      Haptics.selectionAsync();
      onChange(v);
    }
  };
  const moveTo = (p: number) => {
    const clamped = Math.max(0, Math.min(steps, p));
    pos.current = clamped;
    offset.value = clamped;
    emit(clamped);
    return clamped;
  };
  const settle = () => {
    const i = Math.round(pos.current);
    pos.current = i;
    offset.value = withSpring(i, springs.move);
    emit(i);
  };
  const set = (v: number) => {
    const i = indexOf(v);
    pos.current = i;
    offset.value = withSpring(i, springs.move);
    emit(i);
  };

  const onGrant = (e: GestureResponderEvent) => {
    stopMomentum();
    dragging.current = true;
    const x = e.nativeEvent.pageX;
    drag.current = { x, from: pos.current, lastX: x, lastT: Date.now(), v: 0 };
  };
  const onMove = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.pageX;
    const now = Date.now();
    const d = drag.current;
    const dt = Math.max(1, now - d.lastT);
    d.v = 0.8 * ((x - d.lastX) / dt) + 0.2 * d.v;
    d.lastX = x;
    d.lastT = now;
    moveTo(d.from - (x - d.x) / px);
  };
  const onRelease = () => {
    dragging.current = false;
    let v = drag.current.v;
    if (Math.abs(v) < 0.25) {
      settle();
      return;
    }
    let t = Date.now();
    const tick = () => {
      const now = Date.now();
      const dt = Math.min(48, now - t);
      t = now;
      const p = moveTo(pos.current - (v * dt) / px);
      v *= FRICTION ** (dt / 16);
      if (Math.abs(v) < 0.05 || p <= 0 || p >= steps) {
        frame.current = null;
        settle();
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const ticks = useMemo(
    () =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const v = valueAt(i);
        const unit = every * step;
        const isMajor = Math.abs(v / unit - Math.round(v / unit)) < 1e-6;
        const half = every % 2 === 0 && Math.abs((2 * v) / unit - Math.round((2 * v) / unit)) < 1e-6;
        return { i, v, isMajor, half };
      }),
    [steps, step, min, every],
  );
  const half = width / 2;
  const tape = useAnimatedStyle(() => ({ transform: [{ translateX: half - offset.value * px }] }));

  return (
    <View
      style={styles.ruler}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      {...adjustable(label, valueText, value, min, max, step, set)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onResponderTerminate={onRelease}
      onResponderTerminationRequest={() => false}
    >
      {width > 0 ? (
        <Animated.View style={[styles.tape, { width: steps * px + 1 }, tape]} pointerEvents="none">
          {ticks.map((k) => (
            <View
              key={k.i}
              style={[
                styles.tick,
                { left: k.i * px - (k.isMajor ? 1.5 : 1), width: k.isMajor ? 3 : 2, height: k.isMajor ? 30 : k.half ? 20 : 12, backgroundColor: k.isMajor ? colors.textTertiary : colors.hairline },
              ]}
            />
          ))}
          {ticks
            .filter((k) => k.isMajor)
            .map((k) => (
              <View key={`l-${k.i}`} style={[styles.tickLabel, { left: k.i * px - 40 }]}>
                <Label variant="micro" color={colors.textTertiary}>
                  {format(k.v)}
                </Label>
              </View>
            ))}
        </Animated.View>
      ) : null}
      <LinearGradient colors={[colors.base, withAlpha(colors.base, 0)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fade, { left: 0 }]} pointerEvents="none" />
      <LinearGradient colors={[withAlpha(colors.base, 0), colors.base]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fade, { right: 0 }]} pointerEvents="none" />
      <View style={styles.center} pointerEvents="none">
        <View style={[styles.needle, { backgroundColor: gradient[0] }]} />
        <View style={[styles.needleCap, { backgroundColor: gradient[0] }]} />
      </View>
    </View>
  );
}

/**
 * Squares for a small count, such as portions or drinks. Tap a square to
 * set the count to it; tap the last filled one to take one off.
 */
export function CountGrid({
  value,
  max,
  perRow = 10,
  label,
  valueText,
  noneLabel,
  gradient,
  onChange,
}: {
  value: number;
  max: number;
  perRow?: number;
  label: string;
  valueText: string;
  noneLabel: string;
  gradient: Gradient;
  onChange: (v: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const gap = 6;
  const size = width > 0 ? Math.min(44, Math.floor((width - (perRow - 1) * gap) / perRow)) : 0;
  const set = (v: number) => {
    Haptics.selectionAsync();
    onChange(clampStep(v, 0, max, 1));
  };
  return (
    <View style={{ gap: space(2) }}>
      <View
        style={[styles.grid, { gap }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        {...adjustable(label, valueText, value, 0, max, 1, (v) => onChange(v))}
      >
        {size > 0
          ? Array.from({ length: max }, (_, i) => (
              <Square key={i} size={size} on={i < value} color={gradient[0]} onPress={() => set(value === i + 1 ? i : i + 1)} />
            ))
          : null}
      </View>
      <Pressable
        accessibilityElementsHidden
        importantForAccessibility="no"
        onPress={() => set(0)}
        style={[styles.none, value === 0 && { borderColor: gradient[0], backgroundColor: withAlpha(gradient[0], 0.08) }]}
      >
        <Label variant="caption" color={value === 0 ? gradient[0] : colors.textSecondary} style={{ fontWeight: '800' }}>
          {noneLabel}
        </Label>
      </Pressable>
    </View>
  );
}

function Square({ size, on, color, onPress }: { size: number; on: boolean; color: string; onPress: () => void }) {
  const s = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    s.value = withSpring(on ? 1 : 0, { damping: 14, stiffness: 380 });
  }, [on, s]);
  const fill = useAnimatedStyle(() => ({ opacity: s.value, transform: [{ scale: 0.7 + 0.3 * s.value }] }));
  return (
    <Pressable accessibilityElementsHidden importantForAccessibility="no" onPress={onPress} hitSlop={2}>
      <View style={[styles.square, { width: size, height: size }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: 8 }, fill]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ruler: {
    height: RULER_HEIGHT,
    overflow: 'hidden',
    backgroundColor: colors.base,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: radius.card,
    borderColor: colors.hairline,
  },
  tape: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  tick: { position: 'absolute', top: 0, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  tickLabel: { position: 'absolute', top: 44, width: 80, alignItems: 'center' },
  fade: { position: 'absolute', top: 0, bottom: 0, width: 72 },
  center: { position: 'absolute', top: 0, height: 40, left: '50%', width: 4, marginLeft: -2, alignItems: 'center' },
  needle: { position: 'absolute', top: 0, bottom: 0, width: 4, borderRadius: 2 },
  needleCap: { position: 'absolute', bottom: -6, width: 14, height: 14, borderRadius: 7 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  square: { borderWidth: 2, borderRadius: 10, borderColor: colors.hairline, backgroundColor: colors.base, overflow: 'hidden' },
  none: {
    alignSelf: 'flex-start',
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: radius.pill,
    borderColor: colors.hairline,
  },
});
