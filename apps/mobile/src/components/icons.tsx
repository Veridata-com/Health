/**
 * Pixel-art icons drawn with Skia on a 12 by 12 grid (iconPaths.ts). The
 * browser draws the same pixels as inline SVG (icons.web.tsx).
 */
import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { ICON_GRID, SPRITES } from './iconPaths';
import type { IconName } from './iconPaths';
import { spriteLayers } from './pixel/layers';

export type { IconName } from './iconPaths';

const SOFT = 0.3;

/** `stroke` is kept for callers of the old line icons; pixel icons have a fixed weight. */
export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number; stroke?: number }) {
  const layers = useMemo(
    () => spriteLayers(SPRITES[name], { '#': 'solid', '+': 'soft' }).map((l) => ({ soft: l.color === 'soft', path: Skia.Path.MakeFromSVGString(l.d) })),
    [name],
  );
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Group transform={[{ scale: size / ICON_GRID }]}>
        {layers.map((l, i) => (l.path ? <Path key={i} path={l.path} color={color} opacity={l.soft ? SOFT : 1} antiAlias={false} /> : null))}
      </Group>
    </Canvas>
  );
}
