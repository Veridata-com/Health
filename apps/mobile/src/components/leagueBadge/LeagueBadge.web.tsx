/** The league badge as inline SVG for the browser, pixels kept sharp. */
import { createElement, useMemo } from 'react';
import { BADGE_GRID, badgeLayers } from './pixels';

export function LeagueBadge({ tier, size = 48, dim = false }: { tier: number; size?: number; dim?: boolean }) {
  const layers = useMemo(() => badgeLayers(tier), [tier]);
  return createElement(
    'svg',
    { width: size, height: size, viewBox: `0 0 ${BADGE_GRID} ${BADGE_GRID}`, shapeRendering: 'crispEdges', 'aria-hidden': true, style: { display: 'block', flexShrink: 0, opacity: dim ? 0.35 : 1 } },
    ...layers.map((l) => createElement('path', { key: l.color, d: l.d, fill: l.color })),
  );
}
