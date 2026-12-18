/**
 * Rounded line icons drawn with Skia on a 24 point grid (LINES in
 * iconPaths.ts). Pixel art stays for game things through GameIcon; the
 * browser draws the same lines as inline SVG (icons.web.tsx).
 */
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { LINE_GRID, LINES } from './iconPaths';
import type { IconName } from './iconPaths';

export type { IconName } from './iconPaths';

export function Icon({ name, color, size = 24, stroke = 2.2 }: { name: IconName; color: string; size?: number; stroke?: number }) {
  const path = useMemo(() => {
    const p = Skia.Path.MakeFromSVGString(LINES[name]);
    if (!p) return null;
    const s = size / LINE_GRID;
    return Skia.PathBuilder.MakeFromPath(p).transform(Skia.Matrix().scale(s, s)).build();
  }, [name, size]);
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      {path ? <Path path={path} style="stroke" strokeWidth={stroke * (size / LINE_GRID)} strokeCap="round" strokeJoin="round" color={color} /> : null}
    </Canvas>
  );
}
