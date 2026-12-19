/**
 * A league's pixel-art badge, drawn with Skia from the layers in pixels.ts
 * (LeagueBadge.web.tsx draws the same layers as SVG). Greyed out for
 * leagues not reached yet.
 */
import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { BADGE_GRID, badgeLayers } from './pixels';

export function LeagueBadge({ tier, size = 48, dim = false }: { tier: number; size?: number; dim?: boolean }) {
  const layers = useMemo(() => badgeLayers(tier).map((l) => ({ color: l.color, path: Skia.Path.MakeFromSVGString(l.d) })), [tier]);
  return (
    <Canvas style={{ width: size, height: size, opacity: dim ? 0.35 : 1 }} pointerEvents="none">
      <Group transform={[{ scale: size / BADGE_GRID }]}>
        {layers.map((l) => (l.path ? <Path key={l.color} path={l.path} color={l.color} antiAlias={false} /> : null))}
      </Group>
    </Canvas>
  );
}
