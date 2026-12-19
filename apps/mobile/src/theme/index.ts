/**
 * Design tokens for the app, read from packages/design/tokens.json so the
 * palette script in the build checks the same values the app draws with.
 */
import tokens from '@vitalic/design/tokens.json';

type ChapterId = (typeof tokens.chapters)[number]['id'];

export const colors = {
  base: tokens.neutrals.base.hex,
  /** The app's background: a slightly warm off-white, so white cards stand out. */
  canvas: tokens.neutrals.canvas.hex,
  surface1: tokens.neutrals.surface1.hex,
  surface2: tokens.neutrals.surface2.hex,
  hairline: tokens.neutrals.hairline.hex,
  text: tokens.neutrals.textPrimary.hex,
  textSecondary: tokens.neutrals.textSecondary.hex,
  textTertiary: tokens.neutrals.textTertiary.hex,
  risk: tokens.neutrals.signalRed.hex,
  /** White, for labels and icons on a colored fill. */
  onFill: tokens.jobs.primary.on,
  /** The light stripe along a filled bar. */
  highlight: 'rgba(255, 255, 255, 0.35)',
} as const;

/**
 * One color per job, never for decoration (see the design plan): each has a
 * fill, a darker lip for the pressable edge, a light tint for backgrounds,
 * the label color on the fill and a text color for small words on white.
 */
export type JobId = keyof typeof tokens.jobs;
export interface Job {
  fill: string;
  lip: string;
  tint: string;
  on: string;
  text: string;
  /** Second gradient stop, where the job has one (Plus). */
  to?: string;
}
export const jobs = tokens.jobs as Record<JobId, Job>;

/** Font file per weight; the root layout loads these. */
export const fontFamily = (weight: number | string): string => {
  const table = tokens.font.weights as Record<string, string>;
  const w = Number(weight);
  const key = w >= 900 ? '900' : w >= 800 ? '800' : w >= 700 ? '700' : '600';
  return table[key] as string;
};

/** Share card colors: warm paper with ink text, and ink for text on a chapter color. */
export const shareColors = {
  paper: tokens.share.paper.hex,
  ink: tokens.share.ink.hex,
  inkSecondary: tokens.share.inkSecondary.hex,
} as const;

export const chapterColors = Object.fromEntries(tokens.chapters.map((c) => [c.id, c.hex])) as Record<ChapterId, string>;
/** The bright chapter colors, for share cards that print ink on them. */
export const chapterVivid = Object.fromEntries(tokens.chapters.map((c) => [c.id, c.vivid.hex])) as Record<ChapterId, string>;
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

/** Spring settings from the motion tokens, ready for withSpring. */
export const springs = {
  move: { damping: tokens.motion.moveSpring.damping, stiffness: tokens.motion.moveSpring.stiffness },
  data: { damping: tokens.motion.dataSpring.damping, stiffness: tokens.motion.dataSpring.stiffness },
} as const;

/** The chapter after this one in the color sweep (the last wraps to itself). */
export function nextChapter(id: ChapterId): ChapterId {
  const i = chapterOrder.indexOf(id);
  return chapterOrder[Math.min(chapterOrder.length - 1, i + 1)] as ChapterId;
}

/** Gradient from a chapter's color toward the next chapter's color. */
export function chapterGradient(id: ChapterId): readonly [string, string] {
  return [chapterColors[id], chapterColors[nextChapter(id)]] as const;
}

/** A hex color with an alpha from 0 to 1, as rgba(). */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** The Nunio brand colors: Sand for action and reward, Night for the stage. */
export const brand = Object.fromEntries(Object.entries(tokens.brand).map(([k, v]) => [k, v.hex])) as Record<keyof typeof tokens.brand, string>;

/** The Fraunces display face, for titles and the one italic word in a headline. */
export const displayFamily = (weight: number | string, italic = false): string => {
  const table = (italic ? tokens.font.display.italic : tokens.font.display.weights) as Record<string, string>;
  const w = Number(weight);
  const key = w >= 900 ? '900' : w >= 700 ? '700' : '600';
  return table[key] as string;
};

/** Variants set in the display face. Numbers stay in Nunito for its tabular digits. */
export const DISPLAY_VARIANTS = new Set(['display', 'title']);
