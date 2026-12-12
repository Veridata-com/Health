/**
 * Quiz inputs: a number stepper and a list of choice cards. Both offer
 * "Not sure" when the question allows it.
 */
import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { colors, radius, space } from '@/theme';
import { Label } from './ui';

export function NumberStepper({
  value,
  min,
  max,
  step,
  unit,
  color,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  color: string;
  onChange: (v: number) => void;
  label: string;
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
      accessibilityValue={{ min, max, now: value, text: `${value} ${unit}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      {button(-1)}
      <View style={styles.valueBox}>
        <Label variant="display">{String(value)}</Label>
        <Label variant="caption" color={colors.textSecondary}>
          {unit}
        </Label>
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
}: {
  options: { value: string; label: string }[];
  selected: string | undefined;
  color: string;
  onSelect: (value: string) => void;
}) {
  return (
    <View style={{ gap: space(1) }} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === selected;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              Haptics.selectionAsync();
              onSelect(o.value);
            }}
            style={[styles.choice, on && { borderColor: color, backgroundColor: colors.surface2 }]}
          >
            <View style={[styles.dot, on && { borderColor: color }]}>{on ? <View style={[styles.dotFill, { backgroundColor: color }]} /> : null}</View>
            <Label style={{ flex: 1 }}>{o.label}</Label>
          </Pressable>
        );
      })}
    </View>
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
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    padding: space(2),
    borderRadius: radius.inner,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    backgroundColor: colors.surface1,
    minHeight: 56,
  },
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
