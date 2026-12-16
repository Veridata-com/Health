/**
 * Pixel-art game icons drawn with Skia (GameIcon.web.tsx draws the same
 * pixels as inline SVG). Muted draws the icon in grey, for things that are
 * locked or not yet earned.
 */
import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { GAME_GRID, GAME_ICONS, TONE_OF } from './gameIconPaths';
import type { GameIconDef, GameIconName } from './gameIconPaths';
import { toneColors } from './gameIconTones';
import { spriteLayers } from './pixel/layers';

export type { GameIconName } from './gameIconPaths';

export function GameIcon({ name, size = 24, muted = false }: { name: GameIconName; size?: number; muted?: boolean }) {
  const def = GAME_ICONS[name] as GameIconDef;
  const layers = useMemo(() => {
    const tones = toneColors(def, muted);
    return spriteLayers(def.rows, Object.fromEntries(Object.entries(TONE_OF).map(([c, tone]) => [c, tones[tone]]))).map((l) => ({
      color: l.color,
      path: Skia.Path.MakeFromSVGString(l.d),
    }));
  }, [def, muted]);
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Group transform={[{ scale: size / GAME_GRID }]}>
        {layers.map((l) => (l.path ? <Path key={l.color} path={l.path} color={l.color} antiAlias={false} /> : null))}
      </Group>
    </Canvas>
  );
}
