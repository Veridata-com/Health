/**
 * The quiz background: a soft light from the top in the chapter's color and
 * a fainter one from the lower corner in the next chapter's color, so the
 * screen leans toward where the quiz is going. Chapter changes cross-fade
 * the colors over the scene duration.
 */
import { Canvas, Rect, RadialGradient, vec } from '@shopify/react-native-skia';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { chapterColors, colors, motion, nextChapter } from '@/theme';
import type { ChapterId } from '@/theme';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

export function Backdrop({ chapter, corner }: { chapter: ChapterId; corner?: ChapterId }) {
  const cornerId = corner ?? nextChapter(chapter);
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const fromTop = useSharedValue(rgb(chapterColors[chapter]));
  const toTop = useSharedValue(rgb(chapterColors[chapter]));
  const fromCorner = useSharedValue(rgb(chapterColors[cornerId]));
  const toCorner = useSharedValue(rgb(chapterColors[cornerId]));
  const mix = useSharedValue(1);
  const shown = useRef(`${chapter}:${cornerId}`);

  useEffect(() => {
    const key = `${chapter}:${cornerId}`;
    if (shown.current === key) return;
    shown.current = key;
    fromTop.value = toTop.value;
    fromCorner.value = toCorner.value;
    toTop.value = rgb(chapterColors[chapter]);
    toCorner.value = rgb(chapterColors[cornerId]);
    mix.value = 0;
    mix.value = withTiming(1, { duration: reduce ? 0 : motion.sceneMs, easing: Easing.inOut(Easing.quad) });
  }, [chapter, cornerId, reduce, fromTop, toTop, fromCorner, toCorner, mix]);

  const topColors = useDerivedValue(() => {
    const m = mix.value;
    const c = [0, 1, 2].map((i) => Math.round((fromTop.value[i] as number) * (1 - m) + (toTop.value[i] as number) * m));
    return [`rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.30)`, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.08)`, 'rgba(0, 0, 0, 0)'];
  });
  const cornerColors = useDerivedValue(() => {
    const m = mix.value;
    const c = [0, 1, 2].map((i) => Math.round((fromCorner.value[i] as number) * (1 - m) + (toCorner.value[i] as number) * m));
    return [`rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.14)`, 'rgba(0, 0, 0, 0)'];
  });

  return (
    <Canvas style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.base }} pointerEvents="none">
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient c={vec(width * 0.5, -height * 0.08)} r={height * 0.62} colors={topColors} positions={[0, 0.55, 1]} />
      </Rect>
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient c={vec(width * 1.05, height * 1.02)} r={height * 0.5} colors={cornerColors} />
      </Rect>
    </Canvas>
  );
}
