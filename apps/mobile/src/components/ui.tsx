/**
 * Base interface pieces. Text comes in through props from t(); these
 * components hold no text of their own.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { createContext, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { brand, colors, DISPLAY_VARIANTS, displayFamily, fontFamily, jobs, radius, space, springs, type, withAlpha } from '@/theme';

/** Room under the content for the tab bar. */
export const TAB_BAR_HEIGHT = 64;

/** Widest a column of content gets, so lines stay readable on tablets and desktop browsers. */
export const MAX_CONTENT = 640;

/** The width inside a Card on a screen this wide: screen padding, card padding and border taken off. */
export function cardContentWidth(screenWidth: number): number {
  return Math.min(screenWidth, MAX_CONTENT) - space(6) - space(5) - 4;
}

type TextVariant = keyof typeof type;

/** Letter spacing per size, in points: tighter as type gets bigger. */
const TRACKING_FOR: Partial<Record<TextVariant, number>> = { hero: -2, display: -1, title: -0.4 };

/** True when a text color is light, so the text sits on a dark background. */
function isLight(hex: string): boolean {
  const m = /^#([0-9a-f]{6})/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.6;
}

/**
 * Splits "How long will you *live*?" into plain runs and the starred word,
 * which is set upright in the same display face, in the accent colour: the
 * one highlighted word in a Nunio headline.
 */
function italicWord(children: ReactNode, size: number, weight: number, accent: string): ReactNode {
  if (typeof children !== 'string' || !children.includes('*')) return children;
  const parts = children.split(/\*([^*]+)\*/);
  if (parts.length < 3) return children.replace(/\*/g, '');
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <Text key={i} style={{ fontFamily: displayFamily(weight), color: accent, fontSize: size }}>
        {part}
      </Text>
    ) : (
      part
    ),
  );
}

export function Label({
  children,
  variant = 'body',
  color = colors.text,
  accent,
  style,
}: {
  children: ReactNode;
  variant?: TextVariant;
  color?: string;
  /** Color of the starred italic word; sand by default. */
  accent?: string;
  style?: TextStyle;
}) {
  const t = type[variant];
  // A weight set on the style picks the font file; it never reaches the platform as a synthetic weight.
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  const weight = fontWeight && fontWeight !== 'normal' && fontWeight !== 'bold' ? Number(fontWeight) : fontWeight === 'bold' ? 800 : t.weight;
  const display = DISPLAY_VARIANTS.has(variant);
  return (
    <Text
      style={[
        {
          color,
          fontSize: t.size,
          lineHeight: Math.round(t.size * (t.size >= 28 ? 1.15 : 1.4)),
          // Titles are set in Baloo 2; the rest in Nunito. One file per weight, so no synthetic bold is applied.
          fontFamily: display ? displayFamily(weight) : fontFamily(weight),
          // Big type sits tighter; small type keeps its default spacing.
          letterSpacing: display ? -0.3 : (TRACKING_FOR[variant] ?? 0),
          // Nunito's digits are tabular by default, so big animated numbers stay steady.
        },
        rest,
      ]}
      maxFontSizeMultiplier={variant === 'hero' ? 1.3 : 2}
    >
      {italicWord(children, (rest.fontSize as number | undefined) ?? t.size, display ? Math.min(weight, 700) : 700, accent ?? (isLight(color) ? brand.sand : brand.sandText))}
    </Text>
  );
}

/**
 * A scrolling white screen; inside the tabs it leaves room for the floating
 * tab bar.
 */
export function Screen({
  children,
  footer,
  background = colors.canvas,
  tabs = false,
}: {
  children: ReactNode;
  footer?: ReactNode;
  background?: string;
  tabs?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: background }]} edges={tabs ? ['top', 'left', 'right'] : undefined}>
      <ScrollView contentContainerStyle={[styles.content, tabs && { paddingBottom: TAB_BAR_HEIGHT + insets.bottom + space(4) }]}>{children}</ScrollView>
      {footer ? <View style={[styles.footer, tabs && { marginBottom: TAB_BAR_HEIGHT + insets.bottom }]}>{footer}</View> : null}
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

/**
 * Set to true by a screen whose whole background is the accent (the Plus
 * page). The colours flip there: the main button turns warm white with
 * Night text, the way the accent fills a button everywhere else.
 */
export const AccentSurface = createContext(false);

/**
 * The main action: a chunky button with a solid lip under it. On press it
 * sinks onto the lip, so a tap feels physical.
 *
 * Sand is the one accent colour in the app and it is kept for these main
 * buttons alone: one on most screens, never more than three. Every other
 * action is an outline button or a text link, in neutral colours. A
 * destructive confirmation is the only solid button that is not Sand.
 * Solid buttons stand taller than outline ones, so the main action is set
 * apart by size as well as colour.
 */
export function Button({
  label,
  onPress,
  disabled = false,
  destructive = false,
  variant = 'solid',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Red, for the button that confirms a delete. */
  destructive?: boolean;
  variant?: 'solid' | 'outline';
}) {
  const onAccent = useContext(AccentSurface);
  const sink = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value }] }));
  const solid = variant === 'solid';
  const main = onAccent
    ? { fill: brand.warmWhite, lip: brand.sandLip, on: brand.night }
    : destructive
      ? { fill: jobs.risk.fill, lip: jobs.risk.lip, on: jobs.risk.on }
      : { fill: jobs.action.fill, lip: jobs.action.lip, on: jobs.action.on };
  const quiet = onAccent
    ? { fill: 'transparent', lip: withAlpha(brand.night, 0.25), edge: withAlpha(brand.night, 0.25), on: brand.night }
    : { fill: colors.base, lip: colors.hairline, edge: colors.hairline, on: destructive ? jobs.risk.text : colors.text };
  const fill = disabled ? jobs.locked.fill : solid ? main.fill : quiet.fill;
  const lip = disabled ? jobs.locked.lip : solid ? main.lip : quiet.lip;
  const text = disabled ? jobs.locked.on : solid ? main.on : quiet.on;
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
      <View style={[styles.buttonLip, { backgroundColor: lip }]} />
      <Animated.View
        style={[
          styles.button,
          solid ? styles.buttonMain : styles.buttonQuiet,
          { backgroundColor: fill, borderColor: solid ? fill : quiet.edge, borderWidth: solid ? 0 : 2 },
          pressStyle,
        ]}
      >
        <Label variant="headline" color={text} style={solid ? styles.buttonText : { ...styles.buttonText, ...styles.buttonTextQuiet }}>
          {label.toLocaleUpperCase()}
        </Label>
      </Animated.View>
    </AnimatedPressable>
  );
}

/**
 * A quiet action in plain text: Skip, Back, Not now, a link to another
 * page. Neutral ink with an underline, so the accent stays on the main button.
 */
export function TextLink({ label, onPress, color, center = false }: { label: string; onPress: () => void; color?: string; center?: boolean }) {
  const onAccent = useContext(AccentSurface);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} hitSlop={space(1)} style={center ? styles.linkCenter : undefined}>
      <Label variant={center ? 'body' : 'caption'} color={color ?? (onAccent ? brand.night : colors.text)} style={{ fontWeight: '800', textDecorationLine: 'underline' }}>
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
  accent = brand.night,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  help?: string;
  /** The fill when ticked: neutral ink unless a screen needs otherwise. */
  accent?: string;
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
        {checked ? <Icon name="check" color={colors.onFill} size={18} stroke={3.2} /> : null}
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

/**
 * A rounded square with a line icon on a light tint of its color: the
 * leading mark of a list row.
 */
export function IconTile({ name, color, size = 40, filled = false }: { name: IconName; color: string; size?: number; filled?: boolean }) {
  return (
    <View style={[styles.iconTile, { width: size, height: size, borderRadius: Math.round(size * 0.32), backgroundColor: filled ? color : withAlpha(color, 0.12) }]}>
      <Icon name={name} color={filled ? colors.onFill : color} size={Math.round(size * 0.55)} stroke={2.4} />
    </View>
  );
}

/**
 * A thick, fully rounded bar with a light stripe along the fill, for
 * progress that does not animate.
 */
export function Meter({ value, color, height = 16, track = colors.surface2 }: { value: number; color: string; height?: number; track?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      {v > 0 ? (
        <View style={{ width: `${v * 100}%`, minWidth: height, height: '100%', borderRadius: height / 2, backgroundColor: color }}>
          {height >= 8 ? <View style={[styles.stripe, { top: Math.round(height * 0.2), height: Math.max(2, Math.round(height * 0.24)), left: height / 2, right: height / 2 }]} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** A small round dot, for legends and bullets. */
export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** A rounded counter: an icon and a number, for the top bar and rewards. */
export function Pill({ children, color, style }: { children: ReactNode; color?: string; style?: ViewStyle }) {
  return <View style={[styles.pill, color ? { backgroundColor: withAlpha(color, 0.12) } : null, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space(3), gap: space(3), flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  footer: { paddingHorizontal: space(3), paddingBottom: space(2), gap: space(2), width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  buttonWrap: { paddingBottom: LIP, borderRadius: radius.control },
  buttonLip: { position: 'absolute', left: 0, right: 0, bottom: 0, top: LIP, borderRadius: radius.control },
  button: { borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(3), overflow: 'hidden' },
  buttonMain: { minHeight: 58 },
  linkCenter: { alignSelf: 'center', paddingVertical: space(1.25), paddingHorizontal: space(2) },
  buttonQuiet: { minHeight: 48 },
  buttonText: { letterSpacing: 0.8, fontSize: 17 },
  buttonTextQuiet: { fontSize: 15 },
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
  checkText: { flex: 1, gap: space(0.5) },
  card: {
    backgroundColor: colors.base,
    borderRadius: radius.card,
    borderWidth: 2,
    borderColor: colors.hairline,
    padding: space(2.5),
    gap: space(2),
  },
  stripe: { position: 'absolute', borderRadius: radius.pill, backgroundColor: colors.highlight },
  iconTile: { alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space(0.75), borderRadius: radius.pill, paddingHorizontal: space(1.25), paddingVertical: space(0.5), backgroundColor: colors.surface1 },
  glowEdge: { borderRadius: radius.hero, padding: 2, borderBottomWidth: 0 },
  glowInner: { backgroundColor: colors.base, borderRadius: radius.hero - 2, padding: space(3), gap: space(2), overflow: 'hidden' },
  toggle: { width: 52, height: 30, borderWidth: 2, borderRadius: radius.pill, padding: 3, justifyContent: 'center' },
  toggleKnob: { width: 20, height: 20, borderRadius: radius.pill },
  eyebrow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: radius.pill },
  eyebrowText: { letterSpacing: 1.2, fontWeight: '800' },
});
