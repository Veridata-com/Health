/**
 * Pieces for Today and Progress: the day's ring, the one-tap check-in card,
 * the week and month grid, the trend chart and a two-way switch.
 */
import { Canvas, Circle, DashPathEffect, Line, Path, Skia, vec } from '@shopify/react-native-skia';
import type { Factor } from '@vitalic/engine';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '@/components/icons';
import { adjustable, clampStep, RoundButton } from '@/components/quizInputs';
import { Label } from '@/components/ui';
import { num, t } from '@/i18n';
import type { Answers } from '@/quiz/definition';
import { bandOpacity, chapterColors, chapterGradient, colors, motion, radius, space, springs, withAlpha } from '@/theme';
import { meetsTarget } from '@/tracking/habits';
import type { Habit, HabitStatus } from '@/tracking/habits';
import { habitName, shownStep, shownValue, storedValue, unitText, valueText } from '@/tracking/format';
import type { Units } from '@/units';

const GAP_DEG = 8;

/** One arc per daily habit in its chapter color; an arc fills when its check-in is done. */
export function TodayRing({ segments, size = 188, stroke = 12, children }: { segments: { key: string; color: string; done: boolean }[]; size?: number; stroke?: number; children?: ReactNode }) {
  const reduce = useReducedMotion();
  const arcs = useMemo(() => {
    const r = (size - stroke) / 2;
    const c = size / 2;
    const n = Math.max(1, segments.length);
    const step = 360 / n;
    return segments.map((s, i) => {
      const start = -90 + i * step + GAP_DEG / 2;
      const oval = { x: c - r, y: c - r, width: 2 * r, height: 2 * r };
      return { ...s, path: Skia.PathBuilder.Make().addArc(oval, start, step - GAP_DEG).build() };
    });
  }, [segments, size, stroke]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        {arcs.map((a) => (
          <Path key={`t-${a.key}`} path={a.path} style="stroke" strokeWidth={stroke} strokeCap="round" color={withAlpha(a.color, 0.16)} />
        ))}
        {arcs.map((a) => (
          <RingArc key={`f-${a.key}`} path={a.path} done={a.done} color={a.color} stroke={stroke} reduce={reduce} />
        ))}
      </Canvas>
      {children}
    </View>
  );
}

function RingArc({ path, done, color, stroke, reduce }: { path: ReturnType<typeof Skia.Path.Make>; done: boolean; color: string; stroke: number; reduce: boolean }) {
  const end = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    end.value = reduce ? (done ? 1 : 0) : withSpring(done ? 1 : 0, springs.data);
  }, [done, reduce, end]);
  const visible = useDerivedValue(() => (end.value > 0.001 ? 1 : 0));
  return <Path path={path} style="stroke" strokeWidth={stroke} strokeCap="round" color={color} start={0} end={end} opacity={visible} />;
}

/**
 * The one-tap check-in. The value starts at the last check-in or the quiz
 * answer, so a usual day is one tap on the check. The arrows change it first.
 */
export function HabitCard({
  habit,
  logged,
  suggested,
  status,
  factor,
  answers,
  units,
  onLog,
  onClear,
}: {
  habit: Habit;
  logged: number | null;
  suggested: number;
  status?: HabitStatus;
  factor?: Factor;
  answers: Answers;
  units: Units;
  onLog: (value: number) => void;
  onClear: () => void;
}) {
  const color = chapterColors[habit.chapter];
  const [draft, setDraft] = useState(logged ?? suggested);
  useEffect(() => {
    if (logged !== null) setDraft(logged);
  }, [logged]);
  const done = logged !== null;
  const value = done ? (logged as number) : draft;
  const met = done && meetsTarget(habit.id, value, factor, answers);
  const name = habitName(habit.id);

  const set = (shown: number) => {
    const step = shownStep(habit, units);
    const min = shownValue(habit, habit.min, units);
    const max = shownValue(habit, habit.max, units);
    const next = storedValue(habit, clampStep(shown, min, max, step), units);
    setDraft(next);
    // Once logged, a change saves straight away.
    if (done) onLog(next);
  };

  const statusText = status
    ? habit.id === 'smokeFree'
      ? status.counts
        ? t('home.counts')
        : t('home.smokeNeeds', { days: status.streak ?? 0, min: 30 })
      : status.counts
        ? t('home.counts')
        : habit.daily
          ? t('home.needs', { days: status.days, min: 7 })
          : t('home.weightNeeds')
    : null;

  return (
    <View style={[styles.habit, { borderColor: done ? withAlpha(color, 0.55) : withAlpha(colors.hairline, 0.7) }]}>
      {done ? (
        <LinearGradient colors={[withAlpha(color, 0.14), withAlpha(color, 0.02)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      <View style={styles.habitHead}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="headline">{name}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t(`habits.${habit.id}.prompt` as never)}
          </Label>
        </View>
        {met ? <Icon name="check" color={color} size={18} /> : null}
      </View>

      {habit.kind === 'yesNo' ? (
        <View style={styles.yesNo}>
          {[1, 0].map((v) => {
            const chosen = done && logged === v;
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                accessibilityLabel={valueText(habit, v, units)}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  if (chosen) onClear();
                  else onLog(v);
                }}
                style={[styles.choice, { borderColor: chosen ? color : colors.hairline, backgroundColor: chosen ? withAlpha(color, 0.18) : 'transparent' }]}
              >
                <Label variant="body" color={chosen ? colors.text : colors.textSecondary}>
                  {valueText(habit, v, units)}
                </Label>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.amountRow}>
          <RoundButton sign="−" color={color} label="−" onPress={() => set(shownValue(habit, value, units) - shownStep(habit, units))} />
          <View
            style={styles.amount}
            {...adjustable(name, `${valueText(habit, value, units)} ${unitText(habit, units)}`, shownValue(habit, value, units), shownValue(habit, habit.min, units), shownValue(habit, habit.max, units), shownStep(habit, units), set)}
          >
            <Label variant="display">{valueText(habit, value, units)}</Label>
            <Label variant="caption" color={color}>
              {unitText(habit, units)}
            </Label>
          </View>
          <RoundButton sign="+" color={color} label="+" onPress={() => set(shownValue(habit, value, units) + shownStep(habit, units))} />
          <CheckButton
            done={done}
            color={color}
            label={done ? t('home.undo') : t('home.log', { value: `${valueText(habit, value, units)} ${unitText(habit, units)}` })}
            onPress={() => (done ? onClear() : onLog(value))}
          />
        </View>
      )}

      {statusText ? (
        <Label variant="micro" color={status?.counts ? color : colors.textTertiary}>
          {statusText}
        </Label>
      ) : null}
    </View>
  );
}

function CheckButton({ done, color, label, onPress }: { done: boolean; color: string; label: string; onPress: () => void }) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  useEffect(() => {
    if (!done) return;
    scale.value = 0.8;
    scale.value = withSpring(1, { damping: 10, stiffness: 300 });
  }, [done, scale]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ checked: done }}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      hitSlop={8}
    >
      <Animated.View style={[styles.check, { borderColor: color, backgroundColor: done ? color : 'transparent' }, style]}>
        <Icon name="check" color={done ? colors.base : color} size={22} stroke={2.6} />
      </Animated.View>
    </Pressable>
  );
}

/** Two or more options on one sliding pill. */
export function Segmented<T extends string>({ options, value, onChange, color }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; color: string }) {
  const [width, setWidth] = useState(0);
  const slot = options.length ? width / options.length : 0;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(index * slot, springs.move);
  }, [index, slot, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={styles.segmented} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 8)} accessibilityRole="tablist">
      {slot > 0 ? <Animated.View style={[styles.segPill, { width: slot, backgroundColor: withAlpha(color, 0.22), borderColor: withAlpha(color, 0.6) }, pill]} /> : null}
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
          <Label variant="caption" color={o.value === value ? colors.text : colors.textSecondary}>
            {o.label}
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
                  d.state === 'future' && { borderWidth: 1, borderColor: colors.hairline },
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
          <Line p1={vec(0, geometry.zeroY)} p2={vec(width, geometry.zeroY)} color={colors.textTertiary} strokeWidth={1}>
            <DashPathEffect intervals={[4, 4]} />
          </Line>
        ) : null}
        <Path path={geometry.band} color={color} opacity={bandOpacity} />
        <Path path={geometry.line} style="stroke" strokeWidth={2.5} strokeCap="round" strokeJoin="round" color={color} start={0} end={end} />
        {points.length <= 31 ? points.map((p, i) => <Circle key={p.key} cx={geometry.x(i)} cy={geometry.y(p.p50)} r={picked === i ? 6 : 3} color={picked === i ? colors.text : color} />) : null}
        {pickedPoint && picked !== null ? (
          <Line p1={vec(geometry.x(picked), 0)} p2={vec(geometry.x(picked), height)} color={withAlpha(colors.text, 0.3)} strokeWidth={1} />
        ) : null}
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
  habit: { borderRadius: radius.card, borderWidth: 1, padding: space(2), gap: space(1.5), overflow: 'hidden', backgroundColor: withAlpha(colors.surface1, 0.82) },
  habitHead: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  dot: { width: 10, height: 10, borderRadius: 5 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  amount: { flex: 1, alignItems: 'center' },
  check: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  yesNo: { flexDirection: 'row', gap: space(1) },
  choice: { flex: 1, minHeight: 48, borderRadius: radius.inner, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  segPill: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: radius.pill, borderWidth: 1 },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: space(1) },
  gridRow: { flexDirection: 'row', gap: 6 },
  gridCell: { flex: 1, alignItems: 'center' },
  cell: { width: '100%', aspectRatio: 1, maxWidth: 40, borderRadius: 8 },
});
