/**
 * The pixel-art icons as inline SVG for the browser, where every Skia canvas
 * costs a WebGL context and the browser only keeps a few alive.
 */
import { createElement, useMemo } from 'react';
import { ICON_GRID, SPRITES } from './iconPaths';
import type { IconName } from './iconPaths';
import { spriteLayers } from './pixel/layers';

export type { IconName } from './iconPaths';

/** Opacity of the soft '+' pixels. */
export const SOFT = 0.3;

/** `stroke` is kept for callers of the old line icons; pixel icons have a fixed weight. */
export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number; stroke?: number }) {
  const layers = useMemo(() => spriteLayers(SPRITES[name], { '#': 'solid', '+': 'soft' }), [name]);
  return createElement(
    'svg',
    { width: size, height: size, viewBox: `0 0 ${ICON_GRID} ${ICON_GRID}`, shapeRendering: 'crispEdges', 'aria-hidden': true, style: { display: 'block', flexShrink: 0 } },
    ...layers.map((l) => createElement('path', { key: l.color, d: l.d, fill: color, opacity: l.color === 'soft' ? SOFT : 1 })),
  );
}
