/**
 * The rounded line icons as inline SVG for the browser, where every Skia
 * canvas costs a WebGL context and the browser only keeps a few alive.
 */
import { createElement } from 'react';
import { LINE_GRID, LINES } from './iconPaths';
import type { IconName } from './iconPaths';

export type { IconName } from './iconPaths';

export function Icon({ name, color, size = 24, stroke = 2.2 }: { name: IconName; color: string; size?: number; stroke?: number }) {
  return createElement(
    'svg',
    { width: size, height: size, viewBox: `0 0 ${LINE_GRID} ${LINE_GRID}`, fill: 'none', 'aria-hidden': true, style: { display: 'block', flexShrink: 0 } },
    createElement('path', { d: LINES[name], stroke: color, strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round' }),
  );
}
