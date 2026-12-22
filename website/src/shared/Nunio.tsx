/**
 * Nunio, drawn from the app's own drawing code. The head pops out of the
 * shell, nods and blinks; the shell breathes. CSS does the motion, so it
 * stops for people who ask for reduced motion.
 */
import { useMemo } from 'react';
import { nunioHeadOut, nunioParts, nunioTilt, NUNIO_H, NUNIO_W, ringSvg, nunioTopSvg } from '@/brand/nunio';
import type { NunioPose } from '@/brand/nunio';
import { nunioPalette } from './brand';

/** How far the head sits inside the shell for this pose, as the app draws it. */
const shift = (pose: NunioPose) => {
  const out = nunioHeadOut(pose);
  return `translate(${(1 - out) * -46} ${(1 - out) * 30})`;
};

const inner = (doc: string) => doc.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

export function Nunio({
  pose = 'hello',
  width = 200,
  label,
  walk = false,
  className = '',
  delay = 0,
}: {
  pose?: NunioPose;
  width?: number | string;
  label?: string;
  walk?: boolean;
  className?: string;
  /** Seconds before the head pops out. */
  delay?: number;
}) {
  const svg = useMemo(() => {
    const open = nunioParts(nunioPalette, pose);
    const closed = nunioParts(nunioPalette, pose, { blink: true });
    const { x, y } = open.neck;
    return (
      `<svg viewBox="0 0 ${NUNIO_W} ${NUNIO_H}" xmlns="http://www.w3.org/2000/svg">` +
      `<g transform="${shift(pose)} rotate(${nunioTilt(pose)} ${x} ${y})"><g class="n-head" style="transform-origin:${x}px ${y}px;animation-delay:${delay}s,${delay + 1}s">` +
      `<g class="n-open">${inner(open.head)}</g><g class="n-closed">${inner(closed.head)}</g>` +
      `</g></g>` +
      `<g class="n-body">${inner(open.body)}</g>` +
      `</svg>`
    );
  }, [pose, delay]);
  const w = typeof width === 'number' ? `${width}px` : width;
  return (
    <div
      className={`nunio ${walk ? 'walk' : ''} ${className}`}
      style={{ width: w, aspectRatio: `${NUNIO_W} / ${NUNIO_H}` }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** The nine-plate ring, Nunio's shell, used as the logo mark. */
export function Ring({ size = 28 }: { size?: number }) {
  const svg = useMemo(() => ringSvg(nunioPalette).replace(/width="200" height="200"/, `width="${size}" height="${size}"`), [size]);
  return <span aria-hidden style={{ display: 'inline-block', width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Nunio from above, the app icon. */
export function AppIcon({ size = 64 }: { size?: number }) {
  const svg = useMemo(() => nunioTopSvg(nunioPalette, { background: '#16182e', size }), [size]);
  return <span aria-hidden style={{ display: 'inline-block', width: size, height: size, borderRadius: size * 0.23, overflow: 'hidden' }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** The plain SVG text of Nunio in a pose, for drawing on a canvas. */
export function nunioStill(pose: NunioPose): string {
  const p = nunioParts(nunioPalette, pose);
  const { x, y } = p.neck;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${NUNIO_W} ${NUNIO_H}" width="${NUNIO_W * 2}" height="${NUNIO_H * 2}">` +
    `<g transform="${shift(pose)} rotate(${nunioTilt(pose)} ${x} ${y})">${inner(p.head)}</g>${inner(p.body)}</svg>`
  );
}

/** The app icon in its rounded app-icon shape, used as the logo mark. */
export function IconMark({ size = 28 }: { size?: number }) {
  return <img src="/icon.svg" alt="" aria-hidden width={size} height={size} style={{ display: 'block', borderRadius: size * 0.23, flex: 'none' }} />;
}

export function Wordmark({ dark = false, size = 26 }: { dark?: boolean; size?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.35, color: dark ? '#fff' : 'var(--night)' }}>
      <IconMark size={size} />
      <span style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: size * 0.95, letterSpacing: '-0.02em', lineHeight: 1 }}>nunio</span>
    </span>
  );
}
