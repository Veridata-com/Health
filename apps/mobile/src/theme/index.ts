/**
 * Design tokens for the app, read from packages/design/tokens.json so the
 * palette script in the build checks the same values the app draws with.
 */
import tokens from '@vitalic/design/tokens.json';

type ChapterId = (typeof tokens.chapters)[number]['id'];

export const colors = {
  base: tokens.neutrals.base.hex,
  surface1: tokens.neutrals.surface1.hex,
  surface2: tokens.neutrals.surface2.hex,
  hairline: tokens.neutrals.hairline.hex,
  text: tokens.neutrals.textPrimary.hex,
  textSecondary: tokens.neutrals.textSecondary.hex,
  textTertiary: tokens.neutrals.textTertiary.hex,
  risk: tokens.neutrals.signalRed.hex,
} as const;

export const chapterColors = Object.fromEntries(tokens.chapters.map((c) => [c.id, c.hex])) as Record<ChapterId, string>;
export const chapterOrder = tokens.chapters.map((c) => c.id) as ChapterId[];
export type { ChapterId };

/** 8 point grid. */
export const space = (n: number) => n * tokens.spacing;
export const radius = tokens.radius;

export const type = tokens.type;
export const motion = tokens.motion;

/** Mix a color into the base, for the chapter glow (spec: 10%). */
export function mixIntoBase(hex: string, amount = tokens.rules.glowMix): string {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = parse(colors.base);
  const b = parse(hex);
  return `#${a.map((v, i) => Math.round(v + ((b[i] as number) - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** Range bands: the series color at this opacity (spec: 18%). */
export const bandOpacity = tokens.rules.bandOpacity;
