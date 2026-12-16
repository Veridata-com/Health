/**
 * Base interface pieces. Text comes in through props from t(); these
 * components hold no text of their own.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Backdrop } from '@/components/Backdrop';
import { colors, fontFamily, jobs, radius, space, springs, type, withAlpha } from '@/theme';
import type { ChapterId, Job, JobId } from '@/theme';

/** Room under the content for the tab bar. */
export const TAB_BAR_HEIGHT = 64;

/** Widest a column of content gets, so lines stay readable on tablets and desktop browsers. */
export const MAX_CONTENT = 640;

type TextVariant = keyof typeof type;

/** Letter spacing per size, in points: tighter as type gets bigger. */
const TRACKING_FOR: Partial<Record<TextVariant, number>> = { hero: -2, display: -1, title: -0.4 };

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
  // A weight set on the style picks the font file; it never reaches the platform as a synthetic weight.
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  const weight = fontWeight && fontWeight !== 'normal' && fontWeight !== 'bold' ? Number(fontWeight) : fontWeight === 'bold' ? 800 : t.weight;
  return (
    <Text
      style={[
        {
          color,
          fontSize: t.size,
          lineHeight: Math.round(t.size * (t.size >= 28 ? 1.15 : 1.4)),
          // Nunito ships one file per weight, so the weight picks the file and no synthetic bold is applied.
          fontFamily: fontFamily(weight),
          // Big type sits tighter; small type keeps its default spacing.
          letterSpacing: TRACKING_FOR[variant] ?? 0,
          // Nunito's digits are tabular by default, so big animated numbers stay steady.
        },
        rest,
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
          colors={[withAlpha(gradient[0], 0.1), withAlpha(gradient[1], 0.03)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    </LinearGradient>
  );
}

/**
 * A small label in capitals on a tinted pill: for a grade, a status or a
 * chapter name.
 */
export function Eyebrow({ label, color, marker = true }: { label: string; color: string; marker?: boolean }) {
  return (
    <View style={[styles.eyebrow, marker && { backgroundColor: withAlpha(color, 0.1), paddingHorizontal: space(1.25), paddingVertical: 3 }]}>
      <Label variant="micro" color={color} style={styles.eyebrowText}>
        {label.toLocaleUpperCase()}
      </Label>
    </View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The darker edge under a pressable thing, and how far it sinks when pressed. */
const LIP = radius.lip;

/** Darken a hex color, for the lip under a custom color. */
export function shade(hex: string, amount = 0.22): string {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `#${parse(hex).map((v) => Math.round(v * (1 - amount)).toString(16).padStart(2, '0')).join('')}`;
}

/** The job colors for a button: a named job, or a custom color with a lip worked out from it. */
function buttonJob(job: JobId | undefined, color: string | undefined): Job {
  if (job) return jobs[job];
  if (color) return { fill: color, lip: shade(color), tint: withAlpha(color, 0.1), on: '#ffffff', text: color };
  return jobs.primary;
}

/**
 * The main action: a chunky button with a solid lip under it. On press it
 * sinks onto the lip, so a tap feels physical. Outline is the quieter second
 * action: white with a grey edge and the same press.
 */
export function Button({
  label,
  onPress,
  disabled = false,
  color,
  gradient,
  job,
  variant = 'solid',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** A custom fill; prefer job. */
  color?: string;
  /** A two-color fill, for hero moments. */
  gradient?: readonly [string, string];
  job?: JobId;
  variant?: 'solid' | 'outline';
}) {
  const sink = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value }] }));
  const lipStyle = useAnimatedStyle(() => ({ height: LIP - sink.value }));
  const j = buttonJob(job, gradient ? gradient[0] : color);
  const solid = variant === 'solid';
  const fill = disabled ? jobs.locked.fill : solid ? j.fill : colors.base;
  const lip = disabled ? jobs.locked.lip : solid ? (gradient ? shade(gradient[1]) : j.lip) : colors.hairline;
  const text = disabled ? jobs.locked.on : solid ? j.on : (job || color ? j.text : colors.textSecondary);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={() => (sink.value = withSpring(LIP, { damping: 30, stiffness: 900 }))}
      onPressOut={() => (sink.value = withSpring(0, springs.move))}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={styles.buttonWrap}
    >
      <Animated.View style={[styles.buttonLip, { backgroundColor: lip }, lipStyle]} />
      <Animated.View
        style={[
          styles.button,
          { backgroundColor: fill, borderColor: solid ? fill : colors.hairline, borderWidth: solid ? 0 : 2 },
          pressStyle,
        ]}
      >
        {solid && gradient && !disabled ? <LinearGradient colors={[gradient[0], gradient[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
        <Label variant="headline" color={text} style={styles.buttonText}>
          {label.toLocaleUpperCase()}
        </Label>
      </Animated.View>
    </AnimatedPressable>
  );
}

export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} hitSlop={space(1)}>
      <Label variant="caption" color={jobs.drops.text} style={{ fontWeight: '800' }}>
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

/** A round on and off switch; the knob slides to the side that is set. */
export function Toggle({ value, onChange, label, color, disabled = false }: { value: boolean; onChange: (next: boolean) => void; label: string; color: string; disabled?: boolean }) {
  const x = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    x.value = withSpring(value ? 1 : 0, springs.move);
  }, [value, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 22 }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        Haptics.selectionAsync();
        onChange(!value);
      }}
      style={[styles.toggle, { borderColor: value ? color : colors.hairline, backgroundColor: value ? withAlpha(color, 0.22) : colors.surface2, opacity: disabled ? 0.5 : 1 }]}
    >
      <Animated.View style={[styles.toggleKnob, { backgroundColor: value ? color : colors.textTertiary }, knob]} />
    </Pressable>
  );
}

/**
 * A white card with a light border. With onPress it gets a lip and sinks
 * when tapped, like a button; info cards stay flat.
 */
export function Card({ children, style, onPress, tint, accessibilityLabel }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; tint?: string; accessibilityLabel?: string }) {
  const sink = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value }], borderBottomWidth: 2 + LIP - sink.value }));
  if (!onPress) return <View style={[styles.card, tint ? { backgroundColor: withAlpha(tint, 0.08), borderColor: withAlpha(tint, 0.35) } : null, style]}>{children}</View>;
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => (sink.value = withSpring(LIP, { damping: 30, stiffness: 900 }))}
      onPressOut={() => (sink.value = withSpring(0, springs.move))}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[styles.card, tint ? { backgroundColor: withAlpha(tint, 0.08), borderColor: withAlpha(tint, 0.35) } : null, style, pressStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** A rounded counter: an icon and a number, for the top bar and rewards. */
export function Pill({ children, color, style }: { children: ReactNode; color?: string; style?: ViewStyle }) {
  return <View style={[styles.pill, color ? { backgroundColor: withAlpha(color, 0.12) } : null, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space(3), gap: space(3), flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  footer: { paddingHorizontal: space(3), paddingBottom: space(2), gap: space(2), width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  buttonWrap: { minHeight: 52 + LIP, justifyContent: 'flex-start' },
  buttonLip: { position: 'absolute', left: 0, right: 0, bottom: 0, top: LIP, borderRadius: radius.control },
  button: { minHeight: 52, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(3), overflow: 'hidden' },
  buttonText: { letterSpacing: 0.8, fontSize: 17 },
  checkRow: { flexDirection: 'row', gap: space(2), alignItems: 'flex-start', paddingVertical: space(1) },
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  tick: { width: 12, height: 12, borderRadius: 4, backgroundColor: colors.base },
  checkText: { flex: 1, gap: space(0.5) },
  card: {
    backgroundColor: colors.base,
    borderRadius: radius.card,
    borderWidth: 2,
    borderColor: colors.hairline,
    padding: space(2.5),
    gap: space(2),
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space(0.75), borderRadius: radius.pill, paddingHorizontal: space(1.25), paddingVertical: space(0.5), backgroundColor: colors.surface1 },
  glowEdge: { borderRadius: radius.hero, padding: 2, borderBottomWidth: 0 },
  glowInner: { backgroundColor: colors.base, borderRadius: radius.hero - 2, padding: space(3), gap: space(2), overflow: 'hidden' },
  toggle: { width: 52, height: 30, borderWidth: 2, borderRadius: radius.pill, padding: 3, justifyContent: 'center' },
  toggleKnob: { width: 20, height: 20, borderRadius: radius.pill },
  eyebrow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: radius.pill },
  eyebrowText: { letterSpacing: 1.2, fontWeight: '800' },
});
