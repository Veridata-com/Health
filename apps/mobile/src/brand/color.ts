/**
 * Colour mixing in OKLCH, so Nunio can fade toward grey and back without
 * changing lightness: a faded plate keeps its brightness and only loses (or,
 * above 1, gains) chroma. Pure code, shared by the app and the scripts.
 */

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function hexToOklab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  const r = toLinear(((n >> 16) & 255) / 255);
  const g = toLinear(((n >> 8) & 255) / 255);
  const b = toLinear((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabToHex([L, a, b]: [number, number, number]): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb
    .map((c) => Math.round(Math.min(1, Math.max(0, toGamma(Math.max(0, c)))) * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * The colour with its chroma scaled: 0 is a grey of the same lightness, 1 the
 * colour itself, above 1 a more vivid one (clipped to what a screen shows).
 * A slight warm tint keeps the grey from looking cold next to the brand.
 */
export function scaleChroma(hex: string, k: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex) || k === 1) return hex;
  const [L, a, b] = hexToOklab(hex);
  const warm = Math.max(0, 1 - k) * 0.012;
  return oklabToHex([L, a * k + warm * 0.4, b * k + warm]);
}
