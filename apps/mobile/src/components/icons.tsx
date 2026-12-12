/**
 * Line icons drawn with Skia on a 24 point grid. The browser draws the same
 * outlines as inline SVG (icons.web.tsx).
 */
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { PATHS } from './iconPaths';
import type { IconName } from './iconPaths';

export type { IconName } from './iconPaths';

export function Icon({ name, color, size = 24, stroke = 2 }: { name: IconName; color: string; size?: number; stroke?: number }) {
  const path = useMemo(() => {
    const p = Skia.Path.MakeFromSVGString(PATHS[name]);
    if (!p) return null;
    const s = size / 24;
    return Skia.PathBuilder.MakeFromPath(p).transform(Skia.Matrix().scale(s, s)).build();
  }, [name, size]);
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      {path ? <Path path={path} style="stroke" strokeWidth={stroke * (size / 24)} strokeCap="round" strokeJoin="round" color={color} /> : null}
    </Canvas>
  );
}
