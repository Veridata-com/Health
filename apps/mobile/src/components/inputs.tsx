/**
 * Quiz inputs: a number stepper and a list of choice cards. Both offer
 * "Not sure" when the question allows it.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { t } from '@/i18n';
import { colors, mixIntoBase, radius, space, springs } from '@/theme';
import { Label } from './ui';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function NumberStepper({
  value,
  min,
  max,
  step,
  unit,
  color,
  onChange,
  label,
  display,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  color: string;
  onChange: (v: number) => void;
  label: string;
  /** Overrides the shown value, such as 5 ft 8 in. */
  display?: string;
}) {
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const nudge = (dir: 1 | -1) => {
    Haptics.selectionAsync();
    onChange(clamp(value + dir * step));
  };
  const startRepeat = (dir: 1 | -1) => {
    let current = value;
    repeat.current = setInterval(() => {
      current = clamp(current + dir * step * 5);
      onChange(current);
    }, 120);
  };
  const stopRepeat = () => {
    if (repeat.current) clearInterval(repeat.current);
    repeat.current = null;
  };
  const button = (dir: 1 | -1) => (
    <Pressable
      accessibilityElementsHidden
      importantForAccessibility="no"
      onPress={() => nudge(dir)}
      onLongPress={() => startRepeat(dir)}
      onPressOut={stopRepeat}
      style={({ pressed }) => [styles.stepButton, { borderColor: color, opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.bar, { backgroundColor: color }]} />
      {dir === 1 ? <View style={[styles.bar, styles.vertical, { backgroundColor: color }]} /> : null}
    </Pressable>
  );
  return (
    <View
      style={styles.stepper}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: display ?? `${value} ${unit}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      {button(-1)}
      <View style={styles.valueBox}>
        <Label variant="display">{display ?? String(value)}</Label>
        {display ? null : (
          <Label variant="caption" color={colors.textSecondary}>
            {unit}
          </Label>
        )}
      </View>
      {button(1)}
    </View>
  );
}

export function ChoiceList({
  options,
  selected,
  color,
  onSelect,
  gradient,
  columns = 1,
}: {
  options: { value: string; label: string; detail?: string; meter?: number }[];
  selected: string | undefined;
  color: string;
  onSelect: (value: string) => void;
  gradient?: readonly [string, string];
  /** Two columns suit short labels, such as countries. */
  columns?: 1 | 2;
}) {
  return (
    <View style={[{ gap: space(1) }, columns === 2 && styles.grid]} accessibilityRole="radiogroup">
      {options.map((o) => (
        <ChoiceCard
          key={o.value}
          label={o.label}
          detail={o.detail}
          meter={o.meter}
          on={o.value === selected}
          color={color}
          gradient={gradient ?? [color, color]}
          compact={columns === 2}
          onPress={() => onSelect(o.value)}
        />
      ))}
    </View>
  );
}

function ChoiceCard({
  label,
  detail,
  meter,
  on,
  color,
  gradient,
  compact,
  onPress,
}: {
  label: string;
  detail?: string;
  /** 0 to 3 filled bars, for frequency scales. */
  meter?: number;
  on: boolean;
  color: string;
  gradient: readonly [string, string];
  compact: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={label}
      onPressIn={() => (scale.value = withSpring(0.98, springs.move))}
      onPressOut={() => (scale.value = withSpring(1, springs.move))}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[compact ? styles.choiceCompact : null, pressStyle]}
    >
      <LinearGradient
        colors={on ? gradient : [colors.hairline, colors.hairline]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.choiceBorder}
      >
        <View style={[styles.choice, compact && styles.choiceInnerCompact, on && { backgroundColor: mixIntoBase(color, 0.16) }]}>
          <View style={[styles.dot, on && { borderColor: color }]}>{on ? <View style={[styles.dotFill, { backgroundColor: color }]} /> : null}</View>
          <View style={{ flex: 1, gap: 2 }}>
            <Label>{label}</Label>
            {detail ? (
              <Label variant="caption" color={colors.textSecondary}>
                {detail}
              </Label>
            ) : null}
          </View>
          {meter !== undefined ? (
            <View style={styles.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.meterBar, { height: 8 + i * 6, backgroundColor: i < meter ? (on ? gradient[1] : colors.textTertiary) : colors.surface2 }]} />
              ))}
            </View>
          ) : null}
        </View>
      </LinearGradient>
    </AnimatedPressable>
  );
}

export function NotSure({ active, onPress }: { active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={t('quiz.notSure')}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[styles.notSure, active && { backgroundColor: colors.surface2, borderColor: colors.textSecondary }]}
    >
      <Label variant="caption" color={active ? colors.text : colors.textSecondary}>
        {t('quiz.notSure')}
      </Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space(2) },
  stepButton: { width: 56, height: 56, borderRadius: radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  bar: { width: 18, height: 2.5, borderRadius: 2 },
  vertical: { position: 'absolute', width: 2.5, height: 18 },
  valueBox: { alignItems: 'center', minWidth: 140 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 0 },
  choiceBorder: { borderRadius: radius.inner + 2, padding: 1.5 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    padding: space(2),
    borderRadius: radius.inner,
    backgroundColor: colors.surface1,
    minHeight: 56,
  },
  choiceCompact: { width: '48.5%' },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  meterBar: { width: 5, borderRadius: 2 },
  choiceInnerCompact: { padding: space(1.5), gap: space(1), minHeight: 48 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.textTertiary, alignItems: 'center', justifyContent: 'center' },
  dotFill: { width: 10, height: 10, borderRadius: 5 },
  notSure: {
    alignSelf: 'flex-start',
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
});

/**
 * A horizontal slider. Drag or tap the track; screen readers adjust it with
 * swipe up and down.
 */
export function Slider({
  value,
  min,
  max,
  step,
  color,
  label,
  valueText,
  onChange,
  onRelease,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  color: string;
  label: string;
  valueText: string;
  onChange: (v: number) => void;
  onRelease?: (v: number) => void;
}) {
  const width = useRef(1);
  const last = useRef(value);
  const snap = (x: number) => {
    const raw = min + (Math.max(0, Math.min(width.current, x)) / width.current) * (max - min);
    return Math.max(min, Math.min(max, Math.round(raw / step) * step));
  };
  const move = (x: number) => {
    const v = snap(x);
    if (v !== last.current) {
      last.current = v;
      Haptics.selectionAsync();
      onChange(v);
    }
  };
  const p = (value - min) / Math.max(1e-9, max - min);
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: valueText }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const v = Math.max(min, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? step : -step)));
        last.current = v;
        onChange(v);
        onRelease?.(v);
      }}
      onLayout={(e) => (width.current = Math.max(1, e.nativeEvent.layout.width))}
      focusable
      tabIndex={0}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      {...({
        // Arrow keys on web, where the view is focusable.
        onKeyDown: (e: { key: string; preventDefault: () => void }) => {
          const delta = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
          if (!delta) return;
          e.preventDefault();
          const v = Math.max(min, Math.min(max, value + delta));
          last.current = v;
          onChange(v);
          onRelease?.(v);
        },
      } as object)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => move(e.nativeEvent.locationX)}
      onResponderMove={(e) => move(e.nativeEvent.locationX)}
      onResponderRelease={() => onRelease?.(last.current)}
      onResponderTerminationRequest={() => false}
      style={sliderStyles.hit}
    >
      <View style={sliderStyles.track}>
        <View style={[sliderStyles.fill, { width: `${p * 100}%`, backgroundColor: color }]} />
      </View>
      <View style={[sliderStyles.thumb, { left: `${p * 100}%`, borderColor: color }]} pointerEvents="none" />
    </View>
  );
}

const sliderStyles = StyleSheet.create({
  hit: { height: 44, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' },
  fill: { height: 6 },
  thumb: { position: 'absolute', width: 28, height: 28, marginLeft: -14, borderRadius: 14, backgroundColor: colors.text, borderWidth: 3 },
});
