/** The pixel avatar as inline SVG for the browser. */
import { createElement, useMemo } from 'react';
import { AVATAR_GRID, avatarLayers } from './parts';
import type { Avatar } from './parts';

export function AvatarView({ avatar, size = 48, dim = false }: { avatar: Avatar; size?: number; dim?: boolean }) {
  const layers = useMemo(() => avatarLayers(avatar), [avatar]);
  return createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: `0 0 ${AVATAR_GRID} ${AVATAR_GRID}`,
      shapeRendering: 'crispEdges',
      'aria-hidden': true,
      style: { display: 'block', flexShrink: 0, borderRadius: size * 0.22, opacity: dim ? 0.4 : 1 },
    },
    ...layers.map((l) => createElement('path', { key: l.color, d: l.d, fill: l.color })),
  );
}
