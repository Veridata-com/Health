/**
 * One dot per simulation run, placed at the age at death that run drew.
 * Dots fill in run order, so the shape builds up as runs are counted.
 */
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';

interface Layout {
  positions: { x: number; y: number }[];
  r: number;
}

function layout(deaths: number[], fromAge: number, toAge: number, width: number, height: number): Layout {
  const bins = Math.max(1, toAge - fromAge + 1);
  const binWidth = width / bins;
  const counts = new Array<number>(bins).fill(0);
  const binOf = (age: number) => Math.max(0, Math.min(bins - 1, Math.floor(age) - fromAge));
  for (const a of deaths) counts[binOf(a)]!++;
  const most = Math.max(1, ...counts);
  // Largest dot size at which the fullest year still fits the height.
  let d = 8;
  while (d > 1) {
    const perRow = Math.max(1, Math.floor(binWidth / d));
    if (Math.ceil(most / perRow) * d <= height) break;
    d -= 0.25;
  }
  const perRow = Math.max(1, Math.floor(binWidth / d));
  const used = new Array<number>(bins).fill(0);
  const positions = deaths.map((a) => {
    const b = binOf(a);
    const slot = used[b]!++;
    const col = slot % perRow;
    const row = Math.floor(slot / perRow);
    return { x: b * binWidth + (col + 0.5) * (binWidth / perRow), y: height - (row + 0.5) * d };
  });
  return { positions, r: Math.max(0.5, d / 2 - 0.25) };
}

export function DeathDots({
  deaths,
  shown,
  fromAge,
  toAge,
  width,
  height,
  color,
}: {
  deaths: number[];
  /** How many of the runs to draw, in run order. */
  shown: number;
  fromAge: number;
  toAge: number;
  width: number;
  height: number;
  color: string;
}) {
  const { positions, r } = useMemo(() => layout(deaths, fromAge, toAge, width, height), [deaths, fromAge, toAge, width, height]);
  const path = useMemo(() => {
    const b = Skia.PathBuilder.Make();
    const n = Math.min(shown, positions.length);
    for (let i = 0; i < n; i++) {
      const p = positions[i]!;
      b.addCircle(p.x, p.y, r);
    }
    return b.build();
  }, [positions, r, shown]);
  return (
    <Canvas style={{ width, height }}>
      <Path path={path} color={color} />
    </Canvas>
  );
}
