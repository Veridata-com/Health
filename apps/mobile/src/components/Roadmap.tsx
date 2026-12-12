/**
 * The quiz roadmap: a winding road with one stop per chapter and a finish.
 * The part already travelled is drawn in the chapter colors, and a marker
 * springs along the road as questions are answered. The compact version
 * sits at the top of the quiz; the full version is a vertical map with the
 * chapter names, shown between chapters and when the compact one is tapped.
 */
import { Canvas, Circle, DashPathEffect, Group, LinearGradient, Path, Skia, vec } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { cancelAnimation, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { chapterColors, colors, space, springs, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';
import { Label } from './ui';

interface Pt {
  x: number;
  y: number;
}

interface Road {
  path: SkPath;
  /** Position of each stop along the road, 0 to 1. */
  stops: number[];
  xs: number[];
  ys: number[];
}

const SAMPLES = 240;

function buildRoad(points: Pt[], vertical: boolean): Road {
  const segment = (upTo: number) => {
    const b = Skia.PathBuilder.Make();
    const p0 = points[0] as Pt;
    b.moveTo(p0.x, p0.y);
    for (let i = 1; i <= upTo; i++) {
      const a = points[i - 1] as Pt;
      const c = points[i] as Pt;
      if (vertical) {
        const dy = (c.y - a.y) / 2;
        b.cubicTo(a.x, a.y + dy, c.x, c.y - dy, c.x, c.y);
      } else {
        const dx = (c.x - a.x) / 2;
        b.cubicTo(a.x + dx, a.y, c.x - dx, c.y, c.x, c.y);
      }
    }
    return b.build();
  };
  const lengthOf = (p: SkPath) => Skia.ContourMeasureIter(p, false, 1).next()?.length() ?? 0;
  const path = segment(points.length - 1);
  const measure = Skia.ContourMeasureIter(path, false, 1).next();
  const total = measure?.length() ?? 1;
  const stops = points.map((_, i) => (i === 0 ? 0 : lengthOf(segment(i)) / total));
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const [pos] = measure ? measure.getPosTan((i / (SAMPLES - 1)) * total) : [{ x: 0, y: 0 }];
    xs.push(pos.x);
    ys.push(pos.y);
  }
  return { path, stops, xs, ys };
}

/** Chapters travelled: finished chapters count 1, the current one its share answered. */
export function travelled(progress: number[]): number {
  return progress.reduce((s, p) => s + p, 0);
}

function useTravel(target: number, from?: number, delayMs = 0) {
  const reduce = useReducedMotion();
  const value = useSharedValue(from ?? target);
  useEffect(() => {
    value.value = reduce ? target : withDelay(delayMs, withSpring(target, springs.data));
  }, [target, reduce, value, delayMs]);
  return value;
}

function RoadCanvas({
  road,
  chapters,
  progress,
  width,
  height,
  from,
  delayMs,
  stroke,
}: {
  road: Road;
  chapters: ChapterId[];
  progress: number[];
  width: number;
  height: number;
  from?: number;
  delayMs?: number;
  stroke: number;
}) {
  const n = chapters.length;
  const done = travelled(progress);
  const travel = useTravel(done, from, delayMs);
  const end = useDerivedValue(() => {
    const v = travel.value;
    const i = Math.min(n - 1, Math.floor(v));
    const f = v - i;
    const a = road.stops[i] ?? 0;
    const b = road.stops[i + 1] ?? 1;
    return Math.max(0.0001, Math.min(1, a + (b - a) * f));
  });
  const markerX = useDerivedValue(() => {
    const k = end.value * (SAMPLES - 1);
    const i = Math.min(SAMPLES - 2, Math.floor(k));
    const f = k - i;
    return (road.xs[i] as number) * (1 - f) + (road.xs[i + 1] as number) * f;
  });
  const markerY = useDerivedValue(() => {
    const k = end.value * (SAMPLES - 1);
    const i = Math.min(SAMPLES - 2, Math.floor(k));
    const f = k - i;
    return (road.ys[i] as number) * (1 - f) + (road.ys[i + 1] as number) * f;
  });
  const current = chapters[Math.min(n - 1, Math.floor(done))] as ChapterId;
  const stopColors = chapters.map((c) => chapterColors[c]);
  const first = { x: road.xs[0] as number, y: road.ys[0] as number };
  const last = { x: road.xs[SAMPLES - 1] as number, y: road.ys[SAMPLES - 1] as number };
  const pulse = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    pulse.value = withRepeat(withTiming(1, { duration: 1800 }), -1, false);
    return () => cancelAnimation(pulse);
  }, [pulse, reduce]);
  const haloR = useDerivedValue(() => stroke * 1.6 + pulse.value * stroke * 1.8);
  const haloOpacity = useDerivedValue(() => 0.45 * (1 - pulse.value));

  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Path path={road.path} style="stroke" strokeWidth={stroke * 0.6} strokeCap="round" color={colors.textTertiary} opacity={0.55}>
        <DashPathEffect intervals={[stroke * 0.6, stroke * 1.6]} />
      </Path>
      <Path path={road.path} style="stroke" strokeWidth={stroke} strokeCap="round" start={0} end={end}>
        <LinearGradient start={vec(first.x, first.y)} end={vec(last.x, last.y)} colors={stopColors} positions={road.stops.slice(0, n)} />
      </Path>
      {chapters.map((c, i) => {
        const p = road.stops[i] as number;
        const k = Math.round(p * (SAMPLES - 1));
        const finished = (progress[i] ?? 0) >= 1;
        const reached = i <= Math.floor(done);
        return (
          <Group key={c}>
            <Circle cx={road.xs[k] as number} cy={road.ys[k] as number} r={stroke * 1.15} color={reached ? chapterColors[c] : colors.surface2} />
            {!finished ? <Circle cx={road.xs[k] as number} cy={road.ys[k] as number} r={stroke * 0.55} color={reached ? colors.base : colors.hairline} /> : null}
          </Group>
        );
      })}
      <Circle cx={last.x} cy={last.y} r={stroke * 1.15} color={done >= n ? chapterColors[chapters[n - 1] as ChapterId] : colors.surface2} />
      <Circle cx={last.x} cy={last.y} r={stroke * 0.5} color={colors.base} />
      <Circle cx={markerX} cy={markerY} r={haloR} color={withAlpha(chapterColors[current], 1)} opacity={haloOpacity} />
      <Circle cx={markerX} cy={markerY} r={stroke * 1.05} color={colors.text} />
      <Circle cx={markerX} cy={markerY} r={stroke * 0.55} color={chapterColors[current]} />
    </Canvas>
  );
}

/** Compact horizontal roadmap for the top of the quiz. */
export function Roadmap({ chapters, progress, onPress }: { chapters: ChapterId[]; progress: number[]; onPress: () => void }) {
  const [width, setWidth] = useState(0);
  const height = 44;
  const road = useMemo(() => {
    if (width < 40) return null;
    const pad = 12;
    const n = chapters.length;
    const pts = Array.from({ length: n + 1 }, (_, i) => ({
      x: pad + (i * (width - 2 * pad)) / n,
      y: height / 2 + (i % 2 === 0 ? -8 : 8),
    }));
    return buildRoad(pts, false);
  }, [width, chapters.length]);
  const done = Math.min(chapters.length, Math.floor(travelled(progress)));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('quiz.roadmap.label', { done, total: chapters.length })}
      accessibilityHint={t('quiz.roadmap.hint')}
      onPress={onPress}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height }}
    >
      {road ? <RoadCanvas road={road} chapters={chapters} progress={progress} width={width} height={height} stroke={4} /> : null}
    </Pressable>
  );
}

/**
 * The full map: a vertical road with each chapter's name and how far along
 * it the user is. `from` animates the marker from an earlier point.
 */
export function RoadmapFull({
  chapters,
  progress,
  counts,
  width,
  from,
  delayMs = 0,
}: {
  chapters: ChapterId[];
  progress: number[];
  /** Answered and total questions per chapter. */
  counts: { answered: number; total: number }[];
  width: number;
  from?: number;
  delayMs?: number;
}) {
  const n = chapters.length;
  const rowH = 64;
  const height = rowH * n + 24;
  const roadX = 44;
  const road = useMemo(() => {
    const pts = Array.from({ length: n + 1 }, (_, i) => ({ x: roadX + (i % 2 === 0 ? -14 : 14), y: 12 + i * rowH }));
    return buildRoad(pts, true);
  }, [n]);
  const done = travelled(progress);
  return (
    <View style={{ width, height }}>
      <RoadCanvas road={road} chapters={chapters} progress={progress} width={roadX * 2} height={height} from={from} delayMs={delayMs} stroke={6} />
      {chapters.map((c, i) => {
        const y = 12 + i * rowH + rowH / 2 - 14;
        const finished = (progress[i] ?? 0) >= 1;
        const active = !finished && i === Math.floor(done);
        const count = counts[i] ?? { answered: 0, total: 0 };
        return (
          <View key={c} style={[styles.row, { top: y, left: roadX * 2, width: width - roadX * 2 }]}>
            <Label variant="headline" color={finished || active ? chapterColors[c] : colors.textTertiary}>
              {t(`quiz.chapters.${c}` as StringKey)}
            </Label>
            <Label variant="caption" color={colors.textSecondary}>
              {finished ? t('quiz.roadmap.done') : t('quiz.roadmap.count', { answered: count.answered, total: count.total })}
            </Label>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', gap: 2, paddingLeft: space(1) },
});
