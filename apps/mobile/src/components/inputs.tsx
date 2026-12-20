/**
 * Quiz inputs: a list of choice cards, the "Not sure" button and the
 * slider used on the what-if screen.
 */
import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { t } from '@/i18n';
import { colors, radius, space, springs, withAlpha } from '@/theme';
import { Icon } from './icons';
import { Label } from './ui';

/** How far a choice card sinks onto its lip when pressed. */
const LIP = radius.lip;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function ChoiceList({
  options,
  selected,
  color,
  onSelect,
  gradient,
  columns = 1,
  multi = false,
}: {
  options: { value: string; label: string; detail?: string; meter?: number }[];
  /** The chosen value; for a tick-all list, the chosen values joined by commas. */
  selected: string | undefined;
  color: string;
  onSelect: (value: string) => void;
  gradient?: readonly [string, string];
  /** Two columns suit short labels, such as countries. */
  columns?: 1 | 2;
  /** Tick all that fit: each card toggles on its own. */
  multi?: boolean;
}) {
  const chosen = multi ? new Set((selected ?? '').split(',')) : null;
  return (
    <View style={[{ gap: space(1) }, columns === 2 && styles.grid]} accessibilityRole={multi ? undefined : 'radiogroup'}>
      {options.map((o) => (
        <ChoiceCard
          key={o.value}
          label={o.label}
          detail={o.detail}
          meter={o.meter}
          on={chosen ? chosen.has(o.value) : o.value === selected}
          multi={multi}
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
  multi,
}: {
  multi: boolean;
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
  const sink = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value }], borderBottomWidth: 2 + LIP - sink.value }));
  return (
    <AnimatedPressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={label}
      onPressIn={() => (sink.value = withSpring(LIP, { damping: 30, stiffness: 900 }))}
      onPressOut={() => (sink.value = withSpring(0, springs.move))}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[styles.choice, compact && styles.choiceCompact, on && { borderColor: color, backgroundColor: withAlpha(color, 0.08) }, pressStyle]}
    >
          <View style={[styles.dot, multi && styles.box, on && { borderColor: color, backgroundColor: color }]}>{on ? <Icon name="check" color={colors.onFill} size={16} stroke={3.4} /> : null}</View>
          <View style={{ flex: 1, gap: 2 }}>
            <Label color={on ? color : colors.text} style={{ fontWeight: '700' }}>{label}</Label>
            {detail ? (
              <Label variant="caption" color={colors.textSecondary}>
                {detail}
              </Label>
            ) : null}
          </View>
          {meter !== undefined ? (
            <View style={styles.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.meterBar, { height: 8 + i * 6, backgroundColor: i < meter ? (on ? color : colors.textTertiary) : colors.surface2 }]} />
              ))}
            </View>
          ) : null}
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
      style={[styles.notSure, active && { backgroundColor: colors.surface2, borderColor: colors.textTertiary }]}
    >
      <Label variant="caption" color={active ? colors.text : colors.textSecondary} style={{ fontWeight: '800' }}>
        {t('quiz.notSure')}
      </Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 0 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    paddingHorizontal: space(2),
    paddingVertical: space(1.75),
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.hairline,
    backgroundColor: colors.base,
    minHeight: 60,
  },
  choiceCompact: { width: '48.5%', paddingHorizontal: space(1.5), paddingVertical: space(1.25), gap: space(1), minHeight: 52, marginBottom: space(0.5) },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  meterBar: { width: 6, borderRadius: 3 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  box: { borderRadius: 8 },
  notSure: {
    alignSelf: 'flex-start',
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: radius.pill,
    borderWidth: 2,
    borderBottomWidth: 4,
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
        <View style={[sliderStyles.fill, { width: `${p * 100}%`, backgroundColor: color }]}>
          <View style={sliderStyles.stripe} />
        </View>
      </View>
      <View style={[sliderStyles.thumb, { left: `${p * 100}%`, borderColor: color }]} pointerEvents="none" />
    </View>
  );
}

const sliderStyles = StyleSheet.create({
  hit: { height: 44, justifyContent: 'center' },
  track: { height: 14, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
  fill: { height: 14, minWidth: 14, borderRadius: radius.pill },
  stripe: { position: 'absolute', top: 3, left: 7, right: 7, height: 3, borderRadius: radius.pill, backgroundColor: colors.highlight },
  thumb: { position: 'absolute', width: 30, height: 30, marginLeft: -15, borderRadius: 15, backgroundColor: colors.base, borderWidth: 5 },
});
