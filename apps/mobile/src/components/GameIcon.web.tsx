/**
 * The pixel game icons as inline SVG for the browser, where every Skia canvas
 * costs a WebGL context.
 */
import { createElement, useMemo } from 'react';
import { GAME_GRID, GAME_ICONS, TONE_OF } from './gameIconPaths';
import type { GameIconDef, GameIconName } from './gameIconPaths';
import { toneColors } from './gameIconTones';
import { spriteLayers } from './pixel/layers';

export type { GameIconName } from './gameIconPaths';

export function GameIcon({ name, size = 24, muted = false }: { name: GameIconName; size?: number; muted?: boolean }) {
  const def = GAME_ICONS[name] as GameIconDef;
  const layers = useMemo(() => {
    const tones = toneColors(def, muted);
    return spriteLayers(def.rows, Object.fromEntries(Object.entries(TONE_OF).map(([c, tone]) => [c, tones[tone]])));
  }, [def, muted]);
  return createElement(
    'svg',
    { width: size, height: size, viewBox: `0 0 ${GAME_GRID} ${GAME_GRID}`, shapeRendering: 'crispEdges', 'aria-hidden': true, style: { display: 'block', flexShrink: 0 } },
    ...layers.map((l) => createElement('path', { key: l.color, d: l.d, fill: l.color })),
  );
}
