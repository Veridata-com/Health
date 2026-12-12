/**
 * The chapter glow in the browser, drawn with CSS gradients instead of a
 * Skia canvas, because browsers keep only a few WebGL contexts alive. A
 * chapter change cross-fades the new glow in over the scene duration.
 */
import { createElement, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { chapterColors, colors, motion, nextChapter, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';

function glow(chapter: ChapterId, corner: ChapterId): string {
  const top = chapterColors[chapter];
  const low = chapterColors[corner];
  return [
    `radial-gradient(ellipse 120% 62% at 50% -8%, ${withAlpha(top, 0.2)} 0%, ${withAlpha(top, 0.05)} 55%, rgba(0, 0, 0, 0) 100%)`,
    `radial-gradient(ellipse 90% 50% at 105% 102%, ${withAlpha(low, 0.08)} 0%, rgba(0, 0, 0, 0) 100%)`,
  ].join(', ');
}

const layer = { position: 'absolute', inset: 0, pointerEvents: 'none' } as const;

export function Backdrop({ chapter, corner }: { chapter: ChapterId; corner?: ChapterId }) {
  const cornerId = corner ?? nextChapter(chapter);
  const reduce = useReducedMotion();
  const [layers, setLayers] = useState([{ key: 0, image: glow(chapter, cornerId), shown: true }]);
  const count = useRef(0);

  useEffect(() => {
    const image = glow(chapter, cornerId);
    setLayers((prev) => {
      if (prev[prev.length - 1]?.image === image) return prev;
      count.current += 1;
      return [...prev.slice(-1), { key: count.current, image, shown: false }];
    });
  }, [chapter, cornerId]);

  // Show the newest layer one frame after it mounts, so the opacity change animates.
  useEffect(() => {
    const newest = layers[layers.length - 1];
    if (!newest || newest.shown) return;
    const frame = requestAnimationFrame(() => setLayers((prev) => prev.map((l) => (l.key === newest.key ? { ...l, shown: true } : l))));
    return () => cancelAnimationFrame(frame);
  }, [layers]);

  return createElement(
    'div',
    { style: { ...layer, backgroundColor: colors.base }, 'aria-hidden': true },
    ...layers.map((l) =>
      createElement('div', {
        key: l.key,
        style: { ...layer, backgroundImage: l.image, opacity: l.shown ? 1 : 0, transition: `opacity ${reduce ? 0 : motion.sceneMs}ms ease-in-out` },
      }),
    ),
  );
}
