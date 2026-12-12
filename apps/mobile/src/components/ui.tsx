/**
 * Base interface pieces. Text comes in through props from t(); these
 * components hold no text of their own.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Backdrop } from '@/components/Backdrop';
import { colors, radius, space, springs, type, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';

/** Room under the content for the floating tab bar. */
export const TAB_BAR_HEIGHT = 64;

type TextVariant = keyof typeof type;

export function Label({
  children,
  variant = 'body',
  color = colors.text,
  style,
}: {
  children: ReactNode;
  variant?: TextVariant;
  color?: string;
  style?: TextStyle;
}) {
  const t = type[variant];
  return (
    <Text
      style={[
        {
          color,
          fontSize: t.size,
          lineHeight: Math.round(t.size * (t.size >= 28 ? 1.15 : 1.4)),
          fontWeight: String(t.weight) as TextStyle['fontWeight'],
          // Tabular digits keep the big animated numbers steady; other text keeps normal hyphens and spacing.
          fontVariant: variant === 'hero' || variant === 'display' ? ['tabular-nums'] : [],
        },
        style,
      ]}
      maxFontSizeMultiplier={variant === 'hero' ? 1.3 : 2}
    >
      {children}
    </Text>
  );
}

/**
 * A scrolling screen. With a chapter it sits on that chapter's glow; inside
 * the tabs it leaves room for the floating tab bar.
 */
export function Screen({
  children,
  footer,
  background = colors.base,
  chapter,
  corner,
  tabs = false,
}: {
  children: ReactNode;
  footer?: ReactNode;
  background?: string;
  chapter?: ChapterId;
  /** The chapter for the corner glow; defaults to the next one in the sweep. */
  corner?: ChapterId;
  tabs?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={tabs ? ['top', 'left', 'right'] : undefined}>
      {chapter ? <Backdrop chapter={chapter} corner={corner} /> : null}
      <ScrollView contentContainerStyle={[styles.content, tabs && { paddingBottom: TAB_BAR_HEIGHT + insets.bottom + space(4) }]}>{children}</ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

/** Content that rises into place, one block after another. */
export function Reveal({ index = 0, children, style }: { index?: number; children: ReactNode; style?: ViewStyle }) {
  const reduce = useReducedMotion();
  const entering = reduce
    ? FadeIn.duration(120)
    : FadeInDown.delay(Math.min(index, 8) * 70)
        .springify()
        .damping(springs.move.damping)
        .stiffness(springs.move.stiffness);
  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}

/** A card with a gradient edge, for the one thing on a screen that matters most. */
export function GlowCard({ children, gradient, style }: { children: ReactNode; gradient: readonly [string, string]; style?: ViewStyle }) {
  return (
    <LinearGradient colors={[gradient[0], gradient[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.glowEdge}>
      <View style={[styles.glowInner, style]}>
        <LinearGradient
          colors={[withAlpha(gradient[0], 0.16), withAlpha(gradient[1], 0.04)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    </LinearGradient>
  );
}

/** A small rounded tag. */
export function Pill({ label, color, filled = false }: { label: string; color: string; filled?: boolean }) {
  return (
    <View style={[styles.pill, { borderColor: withAlpha(color, 0.5), backgroundColor: filled ? color : withAlpha(color, 0.12) }]}>
      <Label variant="caption" color={filled ? colors.base : color}>
        {label}
      </Label>
    </View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The main action. With a gradient it runs from the chapter color to the
 * next chapter's color, the direction the quiz is heading.
 */
export function Button({
  label,
  onPress,
  disabled = false,
  color = colors.text,
  gradient,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
  gradient?: readonly [string, string];
}) {
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const fill = disabled ? ([colors.surface2, colors.surface2] as const) : (gradient ?? ([color, color] as const));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={() => (scale.value = withSpring(0.97, springs.move))}
      onPressOut={() => (scale.value = withSpring(1, springs.move))}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[styles.button, pressStyle]}
    >
      <LinearGradient colors={fill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Label variant="headline" color={disabled ? colors.textTertiary : colors.base}>
        {label}
      </Label>
    </AnimatedPressable>
  );
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} hitSlop={space(1)}>
      <Label variant="caption" color={colors.textSecondary} style={{ textDecorationLine: 'underline' }}>
        {label}
      </Label>
    </Pressable>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  help,
  accent,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  help?: string;
  accent: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      accessibilityLabel={label}
      accessibilityHint={help}
      onPress={() => {
        Haptics.selectionAsync();
        onChange(!checked);
      }}
      style={styles.checkRow}
    >
      <View style={[styles.box, checked && { backgroundColor: accent, borderColor: accent }]}>
        {checked ? <View style={styles.tick} /> : null}
      </View>
      <View style={styles.checkText}>
        <Label variant="body">{label}</Label>
        {help ? (
          <Label variant="caption" color={colors.textSecondary}>
            {help}
          </Label>
        ) : null}
      </View>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space(3), gap: space(3), flexGrow: 1 },
  footer: { paddingHorizontal: space(3), paddingBottom: space(2), gap: space(2) },
  button: { minHeight: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(3), overflow: 'hidden' },
  checkRow: { flexDirection: 'row', gap: space(2), alignItems: 'flex-start', paddingVertical: space(1) },
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textTertiary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  tick: { width: 12, height: 12, borderRadius: 3, backgroundColor: colors.base },
  checkText: { flex: 1, gap: space(0.5) },
  card: {
    backgroundColor: withAlpha(colors.surface1, 0.82),
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: withAlpha(colors.hairline, 0.7),
    padding: space(3),
    gap: space(2),
  },
  glowEdge: { borderRadius: radius.card, padding: 1.5 },
  glowInner: { backgroundColor: colors.surface1, borderRadius: radius.card - 1.5, padding: space(3), gap: space(2), overflow: 'hidden' },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: space(1.25), paddingVertical: space(0.25) },
});
