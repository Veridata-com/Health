/**
 * The game icons as inline SVG for the browser, where every Skia canvas
 * costs a WebGL context.
 */
import { createElement } from 'react';
import { GAME_ICONS } from './gameIconPaths';
import type { GameIconDef, GameIconName } from './gameIconPaths';
import { toneColors } from './gameIconTones';

export type { GameIconName } from './gameIconPaths';

export function GameIcon({ name, size = 24, muted = false }: { name: GameIconName; size?: number; muted?: boolean }) {
  const def = GAME_ICONS[name] as GameIconDef;
  const tones = toneColors(def, muted);
  return createElement(
    'svg',
    { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, style: { display: 'block', flexShrink: 0, overflow: 'visible' } },
    ...def.layers.map((l, i) =>
      createElement('path', {
        key: i,
        d: l.d,
        fill: l.fill ? tones[l.fill] : 'none',
        stroke: l.stroke ? tones[l.stroke] : 'none',
        strokeWidth: l.width ?? 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
    ),
  );
}
