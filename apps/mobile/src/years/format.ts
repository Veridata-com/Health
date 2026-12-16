/**
 * Text for a years value. Free users see placeholder digits instead: they
 * come from the place the number is shown, never from the number, so the
 * real value cannot reach the screen, the view tree or the page.
 */

/** Formats a number with fixed decimals in the current language. */
export type NumberFormat = (value: number, digits: number) => string;

/** "+1.4" or "−0.3", one decimal. */
export function yearsText(value: number, fmt: NumberFormat): string {
  const rounded = Number(value.toFixed(1));
  return `${rounded >= 0 ? '+' : '−'}${fmt(Math.abs(rounded), 1)}`;
}

/** A small stable hash, so a place always shows the same placeholder and never flickers. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Placeholder digits for a hidden value, always the shape "+d.d" so the
 * width says nothing about the size of the real number. Takes no value on
 * purpose.
 */
export function hiddenYearsText(source: string, fmt: NumberFormat): string {
  const h = hash(source);
  const placeholder = 1 + (h % 8) + ((h >>> 8) % 10) / 10;
  return `+${fmt(placeholder, 1)}`;
}

/** The text a years chip shows: the value for Plus, placeholder digits for everyone else. */
export function shownYearsText(value: number, isPlus: boolean, source: string, fmt: NumberFormat): string {
  return isPlus ? yearsText(value, fmt) : hiddenYearsText(source, fmt);
}
