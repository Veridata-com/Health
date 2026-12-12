/**
 * Base interface pieces. Text comes in through props from t(); these
 * components hold no text of their own.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, space, springs, type } from '@/theme';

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
          // Tabular digits keep animated numbers steady; reading text keeps normal hyphens and spacing.
          fontVariant: variant === 'hero' || variant === 'display' || variant === 'headline' ? ['tabular-nums'] : [],
        },
        style,
      ]}
      maxFontSizeMultiplier={variant === 'hero' ? 1.3 : 2}
    >
      {children}
    </Text>
  );
}

export function Screen({ children, footer, background = colors.base }: { children: ReactNode; footer?: ReactNode; background?: string }) {
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]}>
      <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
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
  card: { backgroundColor: colors.surface1, borderRadius: radius.card, padding: space(3), gap: space(2) },
});
