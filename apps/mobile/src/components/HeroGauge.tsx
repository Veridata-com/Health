/**
 * The results hero: a life arc from 0 to 110. The years lived so far are
 * faint, the years ahead sweep in to the median in the spectrum, and the
 * range sits behind them as a wider band.
 */
import { Canvas, Circle, Path, Skia, SweepGradient, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDerivedValue, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { bandOpacity, chapterColors, colors, springs, withAlpha } from '@/theme';

const START = 150;
const SWEEP = 240;
const MAX_AGE = 110;

export function HeroGauge({
  age,
  p10,
  p50,
  p90,
  size,
  stroke = 14,
  children,
}: {
  age: number;
  p10: number;
  p50: number;
  p90: number;
  size: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  const c = size / 2;
  const r = (size - stroke * 2) / 2;
  const oval = { x: c - r, y: c - r, width: 2 * r, height: 2 * r };
  const deg = (a: number) => (Math.max(0, Math.min(MAX_AGE, a)) / MAX_AGE) * SWEEP;
  const paths = useMemo(() => {
    const arc = (from: number, to: number) => Skia.PathBuilder.Make().addArc(oval, START + deg(from), Math.max(0.5, deg(to) - deg(from))).build();
    return { track: arc(0, MAX_AGE), lived: arc(0, age), ahead: arc(age, p50), band: arc(p10, p90) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [age, p10, p50, p90, size]);
  const end = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    end.value = reduce ? 1 : 0;
    if (!reduce) end.value = withSpring(1, springs.data);
  }, [p50, reduce, end]);
  const marker = useDerivedValue(() => {
    const a = ((START + deg(age) + (deg(p50) - deg(age)) * end.value) * Math.PI) / 180;
    return vec(c + r * Math.cos(a), c + r * Math.sin(a));
  });
  const ageAngle = ((START + deg(age)) * Math.PI) / 180;

  return (
    <View style={{ width: size, height: size * 0.86, alignItems: 'center' }}>
      <Canvas style={{ width: size, height: size }} pointerEvents="none">
        <Path path={paths.track} style="stroke" strokeWidth={stroke} strokeCap="round" color={colors.surface2} />
        <Path path={paths.band} style="stroke" strokeWidth={stroke * 2.2} strokeCap="round" color={chapterColors.sleep} opacity={bandOpacity} />
        <Path path={paths.lived} style="stroke" strokeWidth={stroke} strokeCap="round" color={withAlpha(chapterColors.you, 0.35)} />
        <Path path={paths.ahead} style="stroke" strokeWidth={stroke} strokeCap="round" start={0} end={end}>
          <SweepGradient c={vec(c, c)} colors={[chapterColors.mind, chapterColors.you, chapterColors.sleep, chapterColors.mind]} />
        </Path>
        <Circle cx={c + r * Math.cos(ageAngle)} cy={c + r * Math.sin(ageAngle)} r={stroke * 0.32} color={colors.base} />
        <Circle c={marker} r={stroke * 0.62} color={colors.text} />
      </Canvas>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', paddingBottom: '8%' },
});
