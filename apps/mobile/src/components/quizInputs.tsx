/**
 * Inputs shaped to their question: a ruler for amounts, a week strip for
 * days and an hour dial for sleep. Each one is adjustable by screen readers
 * and by arrow keys on the web.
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
import { adjustable, clampStep } from './adjust';
import { Ruler } from './pickers';
import { Label } from './ui';

export { adjustable, clampStep } from './adjust';

type Gradient = readonly [string, string];

/** The value in large tabular digits with its unit underneath. */
export function BigValue({ text, unit, color }: { text: string; unit: string; color: string }) {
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

/** The value in large digits over a ruler you drag sideways. */
export function BigSlider({
  value,
  min,
  max,
  step,
  display,
  unit,
  gradient,
  label,
  format,
  major,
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
  /** Text for the ruler's labelled ticks; plain numbers by default. */
  format?: (v: number) => string;
  major?: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={{ gap: space(2) }}>
      <BigValue text={display} unit={unit} color={gradient[0]} />
      <Ruler
        value={value}
        min={min}
        max={max}
        step={step}
        label={label}
        valueText={`${display} ${unit}`}
        format={format ?? ((v) => num(v, step < 1 && v % 1 !== 0 ? 1 : 0))}
        gradient={gradient}
        major={major}
        onChange={onChange}
      />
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
          <Path path={arc} style="stroke" strokeWidth={stroke} strokeCap="butt" color={colors.surface2} />
          <Path path={arc} style="stroke" strokeWidth={stroke} strokeCap="butt" start={0} end={end}>
            <LinearGradient start={vec(0, size)} end={vec(size, 0)} colors={[gradient[0], gradient[1]]} />
          </Path>
          {ticks.map((t, i) => (
            <Line key={i} p1={vec(t.a.x, t.a.y)} p2={vec(t.b.x, t.b.y)} color={colors.textTertiary} strokeWidth={2} strokeCap="butt" />
          ))}
          <Circle cx={k.x} cy={k.y} r={stroke * 0.85} color={withAlpha(gradient[1], 0.25)} />
          <Circle cx={k.x} cy={k.y} r={stroke * 0.55} color={colors.text} />
        </Canvas>
        <View style={[StyleSheet.absoluteFill, styles.dialCenter]} pointerEvents="none">
          <BigValue text={display} unit={unit} color={gradient[0]} />
        </View>
      </View>
    </View>
  );
}

/** A soft panel that frames an input. */
export function InputPanel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

const styles = StyleSheet.create({
  bigValue: { alignItems: 'center' },
  week: { flexDirection: 'row', gap: space(0.75) },
  day: {
    width: 42,
    height: 42,
    borderRadius: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  none: {
    alignSelf: 'center',
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  dialCenter: { alignItems: 'center', justifyContent: 'center' },
  panel: { backgroundColor: 'rgba(19, 24, 30, 0.72)', borderRadius: radius.card, padding: space(2.5), borderWidth: 1, borderColor: colors.hairline },
});
