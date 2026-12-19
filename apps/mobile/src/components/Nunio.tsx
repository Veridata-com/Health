/**
 * Nunio, the Nunio tortoise, drawn live: the shell stays still, the head
 * pops out of the shell, blinks every few seconds and, when unhinged, the
 * whole tortoise rattles. With Reduce Motion on he is a still picture.
 */
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import type { ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { nunioHeadOut, nunioParts, nunioTilt, NUNIO_H, NUNIO_W } from '@/brand/nunio';
import type { NunioPalette, NunioPose } from '@/brand/nunio';
import { scaleChroma } from '@/brand/color';
import { brand, chapterOrder, chapterVivid } from '@/theme';

export type { NunioPose };

export const nunioPalette: NunioPalette = {
  plates: chapterOrder.map((id) => chapterVivid[id]),
  sand: brand.sand,
  sandLip: brand.sandLip,
  night: brand.night,
  white: '#ffffff',
};

/** Nunio's colours with their chroma scaled: 0 grey, 1 normal, above 1 extra vivid. */
export function nunioPaletteAt(chroma: number): NunioPalette {
  if (chroma === 1) return nunioPalette;
  return {
    ...nunioPalette,
    plates: nunioPalette.plates.map((c) => scaleChroma(c, chroma)),
    sand: scaleChroma(nunioPalette.sand, chroma),
    sandLip: scaleChroma(nunioPalette.sandLip, chroma),
  };
}

/** How long the colour takes to change. */
const COLOR_MS = 600;

export function Nunio({
  pose = 'hello',
  width = 160,
  popIn = false,
  delay = 0,
  label,
  style,
  chroma = 1,
}: {
  pose?: NunioPose;
  width?: number;
  /** Start with the head inside the shell and pop it out. */
  popIn?: boolean;
  /** Milliseconds before the head pops out. */
  delay?: number;
  /** Read out by screen readers; Nunio is decoration when left out. */
  label?: string;
  style?: ViewStyle;
  /** How much colour shows: 0 grey, 1 normal, 1.15 vivid. Changes fade over 600 ms. */
  chroma?: number;
}) {
  const reduce = useReducedMotion();
  const [blink, setBlink] = useState(false);
  // The colour shown underneath while a new one fades in on top.
  const [under, setUnder] = useState(chroma);
  const fade = useSharedValue(1);
  useEffect(() => {
    if (chroma === under) return;
    if (reduce) {
      setUnder(chroma);
      return;
    }
    fade.value = 0;
    fade.value = withTiming(1, { duration: COLOR_MS, easing: Easing.out(Easing.quad) });
    const done = setTimeout(() => setUnder(chroma), COLOR_MS + 30);
    return () => clearTimeout(done);
  }, [chroma, under, reduce, fade]);
  const palette = useMemo(() => nunioPaletteAt(chroma), [chroma]);
  const underPalette = useMemo(() => nunioPaletteAt(under), [under]);
  const open = useMemo(() => nunioParts(palette, pose), [palette, pose]);
  const closed = useMemo(() => nunioParts(palette, pose, { blink: true }), [palette, pose]);
  const below = useMemo(() => (under === chroma ? null : nunioParts(underPalette, pose, { blink })), [under, chroma, underPalette, pose, blink]);
  const height = (width * NUNIO_H) / NUNIO_W;
  const scale = width / NUNIO_W;

  const target = nunioHeadOut(pose);
  const out = useSharedValue(popIn && !reduce ? 0 : target);
  const tilt = useSharedValue(nunioTilt(pose));
  const shake = useSharedValue(0);

  useEffect(() => {
    if (reduce) {
      out.value = target;
      tilt.value = nunioTilt(pose);
      return;
    }
    out.value = withDelay(delay, withSpring(target, { damping: 9, stiffness: 160, mass: 0.7 }));
    tilt.value = withDelay(delay, withSpring(nunioTilt(pose), { damping: 12, stiffness: 120 }));
    shake.value =
      pose === 'unhinged'
        ? withRepeat(withSequence(withTiming(1, { duration: 50 }), withTiming(-1, { duration: 50 }), withTiming(0, { duration: 50 }), withDelay(900, withTiming(0, { duration: 1 }))), -1)
        : withTiming(0, { duration: 80, easing: Easing.out(Easing.quad) });
  }, [pose, reduce, target, delay, out, tilt, shake]);

  // A blink every three to six seconds, unless the eyes are already shut.
  useEffect(() => {
    if (reduce || pose === 'asleep' || pose === 'proud') return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        setBlink(true);
        timer = setTimeout(() => {
          setBlink(false);
          next();
        }, 130);
      }, 3000 + Math.random() * 3000);
    };
    next();
    return () => clearTimeout(timer);
  }, [pose, reduce]);

  const headStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (1 - out.value) * -46 * scale },
      { translateY: (1 - out.value) * 30 * scale },
      { rotate: `${tilt.value}deg` },
    ],
  }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.value * 2.5}deg` }, { translateX: shake.value * 2 }] }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  const parts = blink ? closed : open;
  const origin = `${(open.neck.x / NUNIO_W) * 100}% ${(open.neck.y / NUNIO_H) * 100}%`;
  return (
    <Animated.View
      style={[{ width, height }, bodyStyle, style]}
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      {below ? (
        <View style={{ position: 'absolute', width, height }}>
          <Animated.View style={[{ position: 'absolute', width, height, transformOrigin: origin }, headStyle]}>
            <SvgXml xml={below.head} width={width} height={height} />
          </Animated.View>
          <SvgXml xml={below.body} width={width} height={height} />
        </View>
      ) : null}
      <Animated.View style={[{ position: 'absolute', width, height }, below ? fadeStyle : null]}>
        <Animated.View style={[{ position: 'absolute', width, height, transformOrigin: origin }, headStyle]}>
          <SvgXml xml={parts.head} width={width} height={height} />
        </Animated.View>
        <View style={{ position: 'absolute', width, height }}>
          <SvgXml xml={open.body} width={width} height={height} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}
