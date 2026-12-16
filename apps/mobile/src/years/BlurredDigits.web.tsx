/**
 * Placeholder digits drawn blurred in the browser with a CSS filter, which
 * costs no WebGL context. The text is never real and is hidden from the
 * accessibility tree; the chip carries the label.
 */
import { createElement } from 'react';
import { fontFamily } from '@/theme';

/** Enough blur that no digit can be read; big type needs relatively less. */
const blurFor = (size: number) => Math.max(3, Math.min(size * 0.22, 5.5));

export function BlurredDigits({ text, size, color }: { text: string; size: number; color: string }) {
  return createElement(
    'span',
    {
      'aria-hidden': true,
      style: {
        display: 'inline-block',
        filter: `blur(${blurFor(size).toFixed(1)}px)`,
        fontFamily: fontFamily(900),
        fontSize: size,
        lineHeight: `${Math.round(size * 1.3)}px`,
        color,
        userSelect: 'none',
        whiteSpace: 'nowrap',
      },
    },
    text,
  );
}
