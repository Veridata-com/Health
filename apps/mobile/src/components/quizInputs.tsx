/**
 * Inputs shaped to their question: a large slider for amounts, a week strip
 * for days, an hour dial for sleep and a counter for small counts. Each one
 * is adjustable by screen readers and by arrow keys on the web.
 */
import { Canvas, Circle, Line, LinearGradient, Path, Skia, vec } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { LinearGradient as Fill } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { num } from '@/i18n';
import { colors, mixIntoBase, radius, space, springs, withAlpha } from '@/theme';
import { Label } from './ui';

type Gradient = readonly [string, string];

export const clampStep = (v: number, min: number, max: number, step: number) =>
  Math.max(min, Math.min(max, Math.round((v - min) / step) * step + min));

/** Props that make a view adjustable by screen readers and arrow keys. */
export function adjustable(label: string, valueText: string, value: number, min: number, max: number, step: number, set: (v: number) => void) {
  const nudge = (d: number) => set(clampStep(value + d, min, max, step));
  return {
    accessible: true,
    accessibilityRole: 'adjustable' as const,
    accessibilityLabel: label,
    accessibilityValue: { text: valueText },
    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => nudge(e.nativeEvent.actionName === 'increment' ? step : -step),
    focusable: true,
    tabIndex: 0 as const,
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': value,
    'aria-valuetext': valueText,
    ...({
      onKeyDown: (e: { key: string; preventDefault: () => void }) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
        if (!d) return;
        e.preventDefault();
        nudge(d);
      },
    } as object),
  };
}

export function RoundButton({ sign, color, onPress, label }: { sign: '+' | '−'; color: string; onPress: () => void; label: string }) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityElementsHidden
      importantForAccessibility="no"
      aria-label={label}
      onPressIn={() => (scale.value = withSpring(0.9, springs.move))}
      onPressOut={() => (scale.value = withSpring(1, springs.move))}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      hitSlop={8}
    >
      <Animated.View style={[styles.round, { borderColor: withAlpha(color, 0.6), backgroundColor: mixIntoBase(color, 0.12) }, style]}>
        <View style={[styles.bar, { backgroundColor: color }]} />
        {sign === '+' ? <View style={[styles.vertical, { backgroundColor: color }]} /> : null}
      </Animated.View>
    </Pressable>
  );
}

/** The value in large tabular digits with its unit underneath. */
function BigValue({ text, unit, color }: { text: string; unit: string; color: string }) {
  return (
    <View style={styles.bigValue} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Label variant="hero" style={{ fontSize: 72, lineHeight: 80 }}>
        {text}
      </Label>
      <Label variant="caption" color={color}>
        {unit}
      </Label>
    </View>
  );
}

/** A large slider with a gradient track and fine steps on either side. */
export function BigSlider({
  value,
  min,
  max,
  step,
  display,
  unit,
  gradient,
  label,
  ends,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  unit: string;
  gradient: Gradient;
  label: string;
  /** Labels under the two ends of the track. */
  ends: [string, string];
  onChange: (v: number) => void;
}) {
  const width = useRef(1);
  const last = useRef(value);
  const p = (value - min) / Math.max(1e-9, max - min);
  const pos = useSharedValue(p);
  useEffect(() => {
    pos.value = withSpring(p, springs.move);
  }, [p, pos]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${pos.value * 100}%` }));
  const thumbStyle = useAnimatedStyle(() => ({ left: `${pos.value * 100}%` }));
  const move = (x: number) => {
    const v = clampStep(min + (Math.max(0, Math.min(width.current, x)) / width.current) * (max - min), min, max, step);
    if (v !== last.current) {
      last.current = v;
      Haptics.selectionAsync();
      onChange(v);
    }
  };
  const set = (v: number) => {
    last.current = v;
    onChange(v);
  };
  return (
    <View style={{ gap: space(2) }}>
      <BigValue text={display} unit={unit} color={gradient[0]} />
      <View style={styles.sliderRow}>
        <RoundButton sign="−" color={gradient[0]} label="−" onPress={() => set(clampStep(value - step, min, max, step))} />
        <View
          style={styles.hit}
          {...adjustable(label, `${display} ${unit}`, value, min, max, step, set)}
          onLayout={(e) => (width.current = Math.max(1, e.nativeEvent.layout.width))}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(e: GestureResponderEvent) => move(e.nativeEvent.locationX)}
          onResponderMove={(e: GestureResponderEvent) => move(e.nativeEvent.locationX)}
          onResponderTerminationRequest={() => false}
        >
          <View style={styles.track} pointerEvents="none">
            <Animated.View style={[styles.fillWrap, fillStyle]}>
              <Fill colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </View>
          <Animated.View style={[styles.thumbWrap, thumbStyle]} pointerEvents="none">
            <View style={[styles.halo, { backgroundColor: withAlpha(gradient[1], 0.22) }]} />
            <View style={[styles.thumb, { borderColor: gradient[1] }]} />
          </Animated.View>
        </View>
        <RoundButton sign="+" color={gradient[1]} label="+" onPress={() => set(clampStep(value + step, min, max, step))} />
      </View>
      <View style={styles.ends}>
        <Label variant="micro" color={colors.textTertiary}>
          {ends[0]}
        </Label>
        <Label variant="micro" color={colors.textTertiary}>
          {ends[1]}
        </Label>
      </View>
    </View>
  );
}

/** Seven day dots: tap a day to fill the week up to it. */
export function DayStrip({
  value,
  days,
  noneLabel,
  display,
  unit,
  gradient,
  label,
  onChange,
}: {
  value: number;
  /** One short label per day, Monday first. */
  days: string[];
  noneLabel: string;
  display: string;
  unit: string;
  gradient: Gradient;
  label: string;
  onChange: (v: number) => void;
}) {
  const set = (v: number) => {
    Haptics.selectionAsync();
    onChange(v);
  };
  return (
    <View style={{ gap: space(3) }}>
      <BigValue text={display} unit={unit} color={gradient[0]} />
      <View style={styles.week} {...adjustable(label, `${display} ${unit}`, value, 0, 7, 1, onChange)}>
        {days.map((d, i) => (
          <DayDot key={`${d}-${i}`} letter={d} on={i < value} gradient={gradient} onPress={() => set(value === i + 1 ? i : i + 1)} />
        ))}
      </View>
      <Pressable
        accessibilityElementsHidden
        importantForAccessibility="no"
        onPress={() => set(0)}
        style={[styles.none, value === 0 && { borderColor: gradient[0], backgroundColor: mixIntoBase(gradient[0], 0.14) }]}
      >
        <Label variant="caption" color={value === 0 ? colors.text : colors.textSecondary}>
          {noneLabel}
        </Label>
      </Pressable>
    </View>
  );
}

function DayDot({ letter, on, gradient, onPress }: { letter: string; on: boolean; gradient: Gradient; onPress: () => void }) {
  const scale = useSharedValue(on ? 1 : 0.92);
  useEffect(() => {
    scale.value = withSpring(on ? 1 : 0.92, springs.move);
  }, [on, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable accessibilityElementsHidden importantForAccessibility="no" onPress={onPress} style={{ flex: 1, alignItems: 'center' }}>
      <Animated.View style={[styles.day, style]}>
        {on ? <Fill colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
        <Label variant="headline" color={on ? colors.base : colors.textSecondary}>
          {letter}
        </Label>
      </Animated.View>
    </Pressable>
  );
}

const DIAL_SWEEP = 270;
const DIAL_START = 135;

/** A round dial for hours, such as sleep per night. Drag around the ring. */
export function HourDial({
  value,
  min,
  max,
  step,
  display,
  unit,
  gradient,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  unit: string;
  gradient: Gradient;
  label: string;
  onChange: (v: number) => void;
}) {
  const size = 264;
  const stroke = 22;
  const c = size / 2;
  const r = c - stroke;
  const last = useRef(value);
  const p = (value - min) / Math.max(1e-9, max - min);
  const end = useSharedValue(p);
  useEffect(() => {
    end.value = withSpring(Math.max(0.001, p), springs.move);
  }, [p, end]);
  const arc = useMemo(
    () => Skia.PathBuilder.Make().addArc({ x: c - r, y: c - r, width: 2 * r, height: 2 * r }, DIAL_START, DIAL_SWEEP).build(),
    [c, r],
  );
  const knob = (frac: number) => {
    const a = ((DIAL_START + frac * DIAL_SWEEP) * Math.PI) / 180;
    return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
  };
  const k = knob(p);
  const ticks = useMemo(() => {
    const out: { a: { x: number; y: number }; b: { x: number; y: number } }[] = [];
    for (let h = Math.ceil(min); h <= max; h++) {
      const a = ((DIAL_START + ((h - min) / (max - min)) * DIAL_SWEEP) * Math.PI) / 180;
      const r1 = r - stroke / 2 - 8;
      const r2 = r - stroke / 2 - (h % 2 === 0 ? 18 : 13);
      out.push({ a: { x: c + r1 * Math.cos(a), y: c + r1 * Math.sin(a) }, b: { x: c + r2 * Math.cos(a), y: c + r2 * Math.sin(a) } });
    }
    return out;
  }, [min, max, c, r]);
  const fromTouch = (x: number, y: number) => {
    let deg = (Math.atan2(y - c, x - c) * 180) / Math.PI;
    deg = (deg - DIAL_START + 720) % 360;
    if (deg > DIAL_SWEEP) deg = deg > DIAL_SWEEP + (360 - DIAL_SWEEP) / 2 ? 0 : DIAL_SWEEP;
    const v = clampStep(min + (deg / DIAL_SWEEP) * (max - min), min, max, step);
    if (v !== last.current) {
      last.current = v;
      Haptics.selectionAsync();
      onChange(v);
    }
  };
  const set = (v: number) => {
    last.current = v;
    onChange(v);
  };
  return (
    <View style={{ alignItems: 'center', gap: space(2) }}>
      <View
        style={{ width: size, height: size }}
        {...adjustable(label, `${display} ${unit}`, value, min, max, step, set)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e: GestureResponderEvent) => fromTouch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        onResponderMove={(e: GestureResponderEvent) => fromTouch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        onResponderTerminationRequest={() => false}
      >
        <Canvas style={{ width: size, height: size }} pointerEvents="none">
          <Path path={arc} style="stroke" strokeWidth={stroke} strokeCap="round" color={colors.surface2} />
          <Path path={arc} style="stroke" strokeWidth={stroke} strokeCap="round" start={0} end={end}>
            <LinearGradient start={vec(0, size)} end={vec(size, 0)} colors={[gradient[0], gradient[1]]} />
          </Path>
          {ticks.map((t, i) => (
            <Line key={i} p1={vec(t.a.x, t.a.y)} p2={vec(t.b.x, t.b.y)} color={colors.textTertiary} strokeWidth={2} strokeCap="round" />
          ))}
          <Circle cx={k.x} cy={k.y} r={stroke * 0.85} color={withAlpha(gradient[1], 0.25)} />
          <Circle cx={k.x} cy={k.y} r={stroke * 0.55} color={colors.text} />
        </Canvas>
        <View style={[StyleSheet.absoluteFill, styles.dialCenter]} pointerEvents="none">
          <BigValue text={display} unit={unit} color={gradient[0]} />
        </View>
      </View>
      <View style={styles.dialButtons}>
        <RoundButton sign="−" color={gradient[0]} label="−" onPress={() => set(clampStep(value - step, min, max, step))} />
        <RoundButton sign="+" color={gradient[1]} label="+" onPress={() => set(clampStep(value + step, min, max, step))} />
      </View>
    </View>
  );
}

/** A counter with a row of pips that fill as the count goes up. */
export function Counter({
  value,
  min,
  max,
  step,
  display,
  unit,
  gradient,
  label,
  pips = 14,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  unit: string;
  gradient: Gradient;
  label: string;
  pips?: number;
  onChange: (v: number) => void;
}) {
  const set = (v: number) => onChange(clampStep(v, min, max, step));
  const filled = Math.min(pips, Math.round(value));
  return (
    <View style={{ gap: space(3) }} {...adjustable(label, `${display} ${unit}`, value, min, max, step, set)}>
      <View style={styles.counterRow}>
        <RoundButton sign="−" color={gradient[0]} label="−" onPress={() => set(value - step)} />
        <BigValue text={display} unit={unit} color={gradient[0]} />
        <RoundButton sign="+" color={gradient[1]} label="+" onPress={() => set(value + step)} />
      </View>
      <View style={styles.pips} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: pips }, (_, i) => (
          <Pip key={i} on={i < filled} color={i < pips / 2 ? gradient[0] : gradient[1]} />
        ))}
        {value > pips ? (
          <Label variant="caption" color={gradient[1]}>
            {`+${num(value - pips)}`}
          </Label>
        ) : null}
      </View>
    </View>
  );
}

function Pip({ on, color }: { on: boolean; color: string }) {
  const s = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    s.value = withSpring(on ? 1 : 0, springs.move);
  }, [on, s]);
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * s.value, transform: [{ scaleY: 0.6 + 0.4 * s.value }] }));
  return <Animated.View style={[styles.pip, { backgroundColor: on ? color : colors.hairline }, style]} />;
}

/** A soft panel that frames an input. */
export function InputPanel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

const styles = StyleSheet.create({
  round: { width: 48, height: 48, borderRadius: radius.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  bar: { width: 16, height: 2.5, borderRadius: 2 },
  vertical: { position: 'absolute', width: 2.5, height: 16, borderRadius: 2 },
  bigValue: { alignItems: 'center' },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  hit: { flex: 1, height: 48, justifyContent: 'center' },
  track: { height: 12, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
  fillWrap: { height: 12, borderRadius: radius.pill, overflow: 'hidden' },
  thumbWrap: { position: 'absolute', width: 40, height: 40, marginLeft: -20, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 40, height: 40, borderRadius: 20 },
  thumb: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.text, borderWidth: 4 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 60 },
  week: { flexDirection: 'row', gap: space(0.75) },
  day: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  none: {
    alignSelf: 'center',
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  dialCenter: { alignItems: 'center', justifyContent: 'center' },
  dialButtons: { flexDirection: 'row', gap: space(6) },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6 },
  pip: { width: 14, height: 28, borderRadius: 5 },
  panel: { backgroundColor: 'rgba(19, 24, 30, 0.72)', borderRadius: radius.card, padding: space(2.5), borderWidth: 1, borderColor: colors.hairline },
});
