/**
 * Filled two-tone game icons drawn with Skia (GameIcon.web.tsx draws the
 * same layers as inline SVG). Muted draws the icon in grey, for things that
 * are locked or not yet earned.
 */
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { GAME_ICONS } from './gameIconPaths';
import type { GameIconDef, GameIconName } from './gameIconPaths';
import { toneColors } from './gameIconTones';

export type { GameIconName } from './gameIconPaths';

export function GameIcon({ name, size = 24, muted = false }: { name: GameIconName; size?: number; muted?: boolean }) {
  const def = GAME_ICONS[name] as GameIconDef;
  const tones = toneColors(def, muted);
  const s = size / 24;
  const paths = useMemo(
    () =>
      def.layers.map((l) => {
        const p = Skia.Path.MakeFromSVGString(l.d);
        return p ? Skia.PathBuilder.MakeFromPath(p).transform(Skia.Matrix().scale(s, s)).build() : null;
      }),
    [def, s],
  );
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      {def.layers.map((l, i) => {
        const path = paths[i];
        if (!path) return null;
        return [
          l.fill ? <Path key={`f${i}`} path={path} color={tones[l.fill]} /> : null,
          l.stroke ? <Path key={`s${i}`} path={path} style="stroke" strokeWidth={(l.width ?? 1.6) * s} strokeCap="round" strokeJoin="round" color={tones[l.stroke]} /> : null,
        ];
      })}
    </Canvas>
  );
}
