/**
 * Custom charts drawn with Skia. Lines draw left to right on first show;
 * with Reduce Motion they appear at once.
 */
import { Canvas, DashPathEffect, Line, Path, Skia, vec } from '@shopify/react-native-skia';
import type { ModelResult } from '@vitalic/engine';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Label } from '@/components/ui';
import { num, t } from '@/i18n';
import { bandOpacity, colors, motion, radius, space } from '@/theme';

/** Light grid lines at these chances. */
const GRID = [0.25, 0.5, 0.75];

type Survival = ModelResult['survival'];

function useDraw(key: unknown) {
  const reduce = useReducedMotion();
  const end = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    end.value = 0;
    end.value = withTiming(1, { duration: reduce ? 0 : motion.sceneMs * 2 });
  }, [key, reduce, end]);
  return end;
}

function linePath(points: { x: number; y: number }[]) {
  const b = Skia.PathBuilder.Make();
  points.forEach((p, i) => (i === 0 ? b.moveTo(p.x, p.y) : b.lineTo(p.x, p.y)));
  return b.build();
}

/** Chance of being alive at each age: the user's median with its band, and the average person. */
export function SurvivalChart({
  you,
  average,
  after,
  color,
  gainColor,
  width,
  height = 200,
}: {
  you: Survival;
  average: Survival;
  /** Optional second curve, for a lever's "after the change". */
  after?: Survival;
  color: string;
  /** Fill between now and after; defaults to the curve color. */
  gainColor?: string;
  width: number;
  height?: number;
}) {
  const from = you[0]?.age ?? 0;
  const to = you[you.length - 1]?.age ?? 110;
  const x = (age: number) => ((age - from) / Math.max(1, to - from)) * width;
  const y = (p: number) => height - p * height;
  const paths = useMemo(() => {
    const band = Skia.PathBuilder.Make();
    you.forEach((s, i) => (i === 0 ? band.moveTo(x(s.age), y(s.p90)) : band.lineTo(x(s.age), y(s.p90))));
    [...you].reverse().forEach((s) => band.lineTo(x(s.age), y(s.p10)));
    band.close();
    const gain = after ? Skia.PathBuilder.Make() : null;
    if (after && gain) {
      after.forEach((s, i) => (i === 0 ? gain.moveTo(x(s.age), y(s.mean)) : gain.lineTo(x(s.age), y(s.mean))));
      [...you].reverse().forEach((s) => gain.lineTo(x(s.age), y(s.mean)));
      gain.close();
    }
    return {
      band: band.build(),
      you: linePath(you.map((s) => ({ x: x(s.age), y: y(s.mean) }))),
      average: linePath(average.map((s) => ({ x: x(s.age), y: y(s.mean) }))),
      after: after ? linePath(after.map((s) => ({ x: x(s.age), y: y(s.mean) }))) : null,
      gain: gain ? gain.build() : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [you, average, after, width, height]);
  const end = useDraw(paths);
  const [picked, setPicked] = useState<number | null>(null);
  const at = (list: Survival, age: number) => list.find((s) => s.age === age)?.mean ?? 0;
  const pickedAge = picked === null ? null : Math.round(from + (picked / width) * (to - from));

  return (
    <View style={{ gap: space(1) }}>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel={t('charts.survivalLabel')}
        onPress={(e) => {
          // Web reports the tap position as offsetX instead of locationX.
          const ev = e.nativeEvent as { locationX?: number; offsetX?: number };
          const x = ev.locationX ?? ev.offsetX;
          if (typeof x === 'number' && Number.isFinite(x)) setPicked(Math.max(0, Math.min(width, x)));
        }}
      >
        <Canvas style={{ width, height }}>
          {GRID.map((g) => (
            <Line key={g} p1={vec(0, y(g))} p2={vec(width, y(g))} color={colors.surface2} strokeWidth={2} strokeCap="round" />
          ))}
          <Path path={paths.band} color={color} opacity={bandOpacity} />
          {paths.gain ? <Path path={paths.gain} color={gainColor ?? color} opacity={bandOpacity * 2} /> : null}
          <Path path={paths.average} color={colors.textTertiary} style="stroke" strokeWidth={2.5} strokeCap="round" end={end}>
            <DashPathEffect intervals={[2, 7]} />
          </Path>
          <Path path={paths.you} color={after ? colors.textTertiary : color} style="stroke" strokeWidth={4} strokeCap="round" strokeJoin="round" end={end} />
          {paths.after ? <Path path={paths.after} color={color} style="stroke" strokeWidth={4} strokeCap="round" strokeJoin="round" end={end} /> : null}
          {picked !== null ? <Line p1={vec(picked, 2)} p2={vec(picked, height - 2)} color={colors.textSecondary} strokeWidth={2} strokeCap="round" /> : null}
        </Canvas>
      </Pressable>
      <View style={styles.axis}>
        <Label variant="micro" color={colors.textTertiary}>
          {num(from)}
        </Label>
        <Label variant="micro" color={colors.textTertiary}>
          {num(to)}
        </Label>
      </View>
      <Label variant="caption" color={colors.textSecondary}>
        {pickedAge === null
          ? t('charts.survivalHint')
          : after
            ? t('charts.survivalReadAfter', { age: pickedAge, you: num(at(you, pickedAge) * 100), after: num(at(after, pickedAge) * 100), average: num(at(average, pickedAge) * 100) })
            : t('charts.survivalRead', { age: pickedAge, you: num(at(you, pickedAge) * 100), average: num(at(average, pickedAge) * 100) })}
      </Label>
    </View>
  );
}

/** Share of deaths at each age, with the middle 80% in color and the median marked. */
export function AgeAtDeathChart({ result, color, width, height = 140 }: { result: ModelResult; color: string; width: number; height?: number }) {
  const data = result.ageAtDeath;
  const from = data[0]?.age ?? 0;
  const to = data[data.length - 1]?.age ?? 110;
  const most = Math.max(...data.map((d) => d.share), 1e-9);
  const barW = width / Math.max(1, to - from + 1);
  const { low, high } = result.ageAtDeathMiddle80;
  const paths = useMemo(() => {
    const inside = Skia.PathBuilder.Make();
    const outside = Skia.PathBuilder.Make();
    for (const d of data) {
      const h = (d.share / most) * height;
      const w = Math.max(1, barW - 1.5);
      const rect = { x: (d.age - from) * barW + 0.75, y: height - h, width: w, height: h };
      (d.age >= low && d.age <= high ? inside : outside).addRRect({ rect, rx: Math.min(w / 2, h / 2), ry: Math.min(w / 2, h / 2) });
    }
    return { inside: inside.build(), outside: outside.build() };
  }, [data, most, height, barW, from, low, high]);
  const mx = (result.medianAgeAtDeath - from + 0.5) * barW;
  return (
    <View style={{ gap: space(1) }}>
      <Canvas style={{ width, height }}>
        <Path path={paths.outside} color={colors.surface2} />
        <Path path={paths.inside} color={color} />
        <Line p1={vec(mx, 2)} p2={vec(mx, height - 2)} color={colors.text} strokeWidth={3} strokeCap="round" />
      </Canvas>
      <View style={styles.axis}>
        <Label variant="micro" color={colors.textTertiary}>
          {num(from)}
        </Label>
        <Label variant="micro" color={colors.textTertiary}>
          {num(to)}
        </Label>
      </View>
      <Label variant="caption" color={colors.textSecondary}>
        {t('charts.ageAtDeathRead', { median: num(result.medianAgeAtDeath), low: num(low), high: num(high) })}
      </Label>
    </View>
  );
}

/** One cause: the user's band and median, and the average person's median as a tick. */
export function CompareBar({ you, average, max, color }: { you: { p10: number; p50: number; p90: number }; average: number; max: number; color: string }) {
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%` as const;
  return (
    <View style={styles.track}>
      <View style={[styles.band, { left: pct(you.p10), width: `${Math.max(1, ((you.p90 - you.p10) / max) * 100)}%`, backgroundColor: color, opacity: bandOpacity }]} />
      <View style={[styles.fill, { width: pct(you.p50), backgroundColor: color }]}>
        <View style={styles.stripe} />
      </View>
      <View style={[styles.tick, { left: pct(average) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 14, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  band: { position: 'absolute', top: 0, bottom: 0, borderRadius: radius.pill },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, minWidth: 14, borderRadius: radius.pill },
  stripe: { position: 'absolute', top: 3, left: 7, right: 7, height: 3, borderRadius: radius.pill, backgroundColor: colors.highlight },
  tick: { position: 'absolute', top: -4, bottom: -4, width: 4, marginLeft: -2, borderRadius: 2, backgroundColor: colors.text },
});
