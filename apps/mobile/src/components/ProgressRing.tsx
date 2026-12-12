/**
 * The quiz progress ring: one arc per chapter in its color. Finished
 * chapters are filled, the current one fills as its questions are answered.
 * At the end the ring holds the full spectrum, the app's mark.
 */
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { chapterColors, colors } from '@/theme';
import type { ChapterId } from '@/theme';

const GAP_DEG = 6;

export function ProgressRing({
  chapters,
  progress,
  size = 44,
  stroke = 5,
  label,
}: {
  chapters: ChapterId[];
  /** 0 to 1 per chapter, same order as chapters. */
  progress: number[];
  size?: number;
  stroke?: number;
  label: string;
}) {
  const paths = useMemo(() => {
    const r = (size - stroke) / 2;
    const c = size / 2;
    const step = 360 / chapters.length;
    return chapters.map((id, i) => {
      const start = -90 + i * step + GAP_DEG / 2;
      const sweep = step - GAP_DEG;
      const oval = { x: c - r, y: c - r, width: 2 * r, height: 2 * r };
      const track = Skia.PathBuilder.Make().addArc(oval, start, sweep).build();
      const p = Math.max(0, Math.min(1, progress[i] ?? 0));
      const fill = Skia.PathBuilder.Make().addArc(oval, start, sweep * Math.max(p, 0.0001)).build();
      return { id, track, fill, p };
    });
  }, [chapters, progress, size, stroke]);

  return (
    <Canvas style={{ width: size, height: size }} accessibilityRole="progressbar" accessibilityLabel={label}>
      {paths.map(({ id, track }) => (
        <Path key={`t-${id}`} path={track} style="stroke" strokeWidth={stroke} strokeCap="round" color={colors.hairline} />
      ))}
      {paths.map(({ id, fill, p }) =>
        p > 0 ? <Path key={`f-${id}`} path={fill} style="stroke" strokeWidth={stroke} strokeCap="round" color={chapterColors[id]} /> : null,
      )}
    </Canvas>
  );
}
