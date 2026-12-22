/**
 * Nunio and one line in a speech bubble. The bubble pops in a moment after
 * he does, so the line reads as his.
 */
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { Label } from '@/components/ui';
import { Nunio } from '@/components/Nunio';
import type { NunioPose } from '@/components/Nunio';
import { brand, space } from '@/theme';

export function NunioSays({
  line,
  pose = 'hello',
  width = 150,
  popIn = true,
  dark = false,
  side = false,
  chroma = 1,
  style,
}: {
  line: string;
  pose?: NunioPose;
  width?: number;
  popIn?: boolean;
  /** On a night background: a night-blue bubble with light words. */
  dark?: boolean;
  /** Nunio on the left and the bubble beside him, for tight screens. */
  side?: boolean;
  /** Nunio's colour: 0 grey, 1 normal, 1.15 vivid. */
  chroma?: number;
  style?: ViewStyle;
}) {
  const reduce = useReducedMotion();
  const bubbleBg = dark ? brand.nightSurface : brand.warmWhite;
  const border = dark ? brand.sand : brand.night;
  return (
    <View style={[side ? styles.row : styles.wrap, style]} accessible accessibilityRole="text" accessibilityLabel={line}>
      {side ? <Nunio pose={pose} width={width} popIn={popIn} delay={150} chroma={chroma} /> : null}
      <Animated.View
        entering={reduce ? FadeIn.duration(120) : ZoomIn.delay(popIn ? 450 : 0).springify().damping(12)}
        style={[styles.bubble, side && styles.bubbleSide, { backgroundColor: bubbleBg, borderColor: border }]}
      >
        <Label variant={side ? 'body' : 'headline'} color={dark ? brand.warmWhite : brand.night} style={{ textAlign: side ? 'left' : 'center', fontWeight: '800' }}>
          {line}
        </Label>
        {side ? null : <View style={[styles.tail, { borderTopColor: border }]} />}
        {side ? null : <View style={[styles.tailInner, { borderTopColor: bubbleBg }]} />}
      </Animated.View>
      {side ? null : <Nunio pose={pose} width={width} popIn={popIn} delay={150} chroma={chroma} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space(1.5) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  bubbleSide: { flex: 1, borderBottomLeftRadius: 4 },
  bubble: {
    borderWidth: 3,
    borderRadius: 20,
    paddingHorizontal: space(2.5),
    paddingVertical: space(1.5),
    maxWidth: 320,
  },
  tail: {
    position: 'absolute',
    bottom: -14,
    right: '28%',
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  tailInner: {
    position: 'absolute',
    bottom: -9,
    right: '28%',
    marginRight: 3,
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
