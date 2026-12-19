/**
 * Little floating things from Nunio's world: shell plates, hearts, streak
 * flames, an hourglass, sparkles. Drawn with Nunio's own Night outline.
 */
import type { CSSProperties } from 'react';

const NIGHT = '#16182e';

export const PLATES = ['#ccc3ff', '#719def', '#77dbff', '#00b3c2', '#56ecb5', '#70b445', '#e6cf3a', '#d98b09', '#ffb78b'];

type Item = { size?: number; className?: string; style?: CSSProperties };

/** A shell plate: a chunky rounded hexagon with a darker lip. */
export function Plate({ size = 56, color = PLATES[1]!, className = '', style }: Item & { color?: string }) {
  return (
    <svg className={`item ${className}`} viewBox="0 0 100 100" style={{ width: size, ...style }} aria-hidden>
      <path d="M30 18 H70 L90 50 L70 86 H30 L10 50 Z" transform="translate(0 6)" fill={NIGHT} strokeLinejoin="round" stroke={NIGHT} strokeWidth="8" />
      <path d="M30 14 H70 L90 48 L70 82 H30 L10 48 Z" fill={color} stroke={NIGHT} strokeWidth="6" strokeLinejoin="round" />
      <path d="M32 26 H56" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

export function Heart({ size = 54, className = '', style }: Item) {
  return (
    <svg className={`item ${className}`} viewBox="0 0 100 92" style={{ width: size, ...style }} aria-hidden>
      <path d="M50 86 C20 64 6 48 6 30 A22 22 0 0 1 50 20 A22 22 0 0 1 94 30 C94 48 80 64 50 86 Z" fill="#e23744" stroke={NIGHT} strokeWidth="6" strokeLinejoin="round" />
      <ellipse cx="28" cy="30" rx="8" ry="6" fill="#fff" opacity="0.6" />
    </svg>
  );
}

export function Flame({ size = 50, className = '', style }: Item) {
  return (
    <svg className={`item ${className}`} viewBox="0 0 80 100" style={{ width: size, ...style }} aria-hidden>
      <path d="M40 4 C46 22 72 34 72 62 A32 32 0 0 1 8 62 C8 46 18 38 24 30 C26 42 32 46 36 46 C32 30 34 16 40 4 Z" fill="#eb7018" stroke={NIGHT} strokeWidth="6" strokeLinejoin="round" />
      <path d="M40 52 C46 60 54 64 54 74 A14 14 0 0 1 26 74 C26 66 34 60 40 52 Z" fill="#f5b230" />
    </svg>
  );
}

export function Hourglass({ size = 56, className = '', style }: Item) {
  return (
    <svg className={`item ${className}`} viewBox="0 0 80 110" style={{ width: size, ...style }} aria-hidden>
      <rect x="6" y="4" width="68" height="14" rx="6" fill="#6113cb" stroke={NIGHT} strokeWidth="5" />
      <rect x="6" y="92" width="68" height="14" rx="6" fill="#6113cb" stroke={NIGHT} strokeWidth="5" />
      <path d="M16 18 H64 C64 40 46 46 46 55 C46 64 64 70 64 92 H16 C16 70 34 64 34 55 C34 46 16 40 16 18 Z" fill="#fff" stroke={NIGHT} strokeWidth="5" strokeLinejoin="round" />
      <path d="M24 30 H56 C54 40 44 44 40 50 C36 44 26 40 24 30 Z" fill="#f5b230" />
      <path d="M40 60 L40 80 M24 88 C30 78 50 78 56 88 Z" stroke="#f5b230" strokeWidth="4" fill="#f5b230" strokeLinecap="round" />
    </svg>
  );
}

export function Sparkle({ size = 30, color = '#f5b230', className = '', style }: Item & { color?: string }) {
  return (
    <svg className={`item ${className}`} viewBox="0 0 60 60" style={{ width: size, ...style }} aria-hidden>
      <path d="M30 3 C33 20 40 27 57 30 C40 33 33 40 30 57 C27 40 20 33 3 30 C20 27 27 20 30 3 Z" fill={color} stroke={NIGHT} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

/** A green check badge, like a finished habit in the app. */
export function Check({ size = 54, className = '', style }: Item) {
  return (
    <svg className={`item ${className}`} viewBox="0 0 100 100" style={{ width: size, ...style }} aria-hidden>
      <circle cx="50" cy="56" r="40" fill={NIGHT} />
      <circle cx="50" cy="50" r="40" fill="#12a77a" stroke={NIGHT} strokeWidth="6" />
      <path d="M32 52 L45 64 L69 38" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
