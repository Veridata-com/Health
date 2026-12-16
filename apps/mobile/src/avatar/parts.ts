/**
 * Pixel avatars on a 16 by 16 grid, in the same hand as the badges and icons.
 * An avatar is a choice per part (skin, hair, hair color, top, background,
 * extra). Everyone starts with a random mix of the free parts, with every
 * skin tone equally likely. A few parts open with a streak, the rarest with
 * Plus.
 */
import { spriteLayers } from '../components/pixel/layers';
import type { PixelLayer } from '../components/pixel/layers';

export const AVATAR_GRID = 16;

export type PartId = 'skin' | 'hair' | 'hairColor' | 'top' | 'bg' | 'extra';

/** How a part opens: free, after a best streak of some days, or with Plus. */
export type Need = { streak: number } | { plus: true } | null;

export interface Choice {
  id: string;
  /** Colors for color parts; unused for shapes. */
  color?: string;
  need: Need;
}

const free = (id: string, color?: string): Choice => ({ id, color, need: null });
const streak = (days: number, id: string, color?: string): Choice => ({ id, color, need: { streak: days } });
const plus = (id: string, color?: string): Choice => ({ id, color, need: { plus: true } });

/** Six skin tones, light to deep, all free and equally likely. */
const SKIN: Choice[] = [
  free('s1', '#ffdcbf'),
  free('s2', '#f3c48f'),
  free('s3', '#dfa772'),
  free('s4', '#bf8150'),
  free('s5', '#8e5733'),
  free('s6', '#5e3a22'),
];

const HAIR: Choice[] = [
  free('short'),
  free('long'),
  free('curly'),
  free('bun'),
  free('buzz'),
  free('wrap'),
  free('bald'),
  streak(7, 'spiky'),
  plus('mohawk'),
];

const HAIR_COLOR: Choice[] = [
  free('black', '#221b18'),
  free('dark', '#4a2c1a'),
  free('brown', '#80502d'),
  free('blond', '#e5bd5a'),
  free('red', '#b8492c'),
  free('grey', '#b9b9b9'),
  streak(14, 'violet', '#8a5cff'),
  plus('pink', '#ff6fae'),
  plus('sky', '#3fb2ff'),
];

const TOP: Choice[] = [
  free('green', '#19b26b'),
  free('blue', '#2f7bff'),
  free('orange', '#ff8a1f'),
  free('purple', '#8b5cf6'),
  free('red', '#ef4646'),
  free('teal', '#14a7a0'),
  streak(3, 'navy', '#2a3570'),
  streak(30, 'white', '#f4f6f9'),
  plus('gold', '#ffc233'),
  plus('night', '#1f2430'),
];

const BG: Choice[] = [
  free('mint', '#d9f6e8'),
  free('sky', '#dcecff'),
  free('peach', '#ffe6d3'),
  free('lilac', '#ece3ff'),
  streak(7, 'sun', '#fff1b8'),
  streak(14, 'rose', '#ffd6e6'),
  plus('night', '#2b2350'),
  plus('aurora', '#b8f3e6'),
];

const EXTRA: Choice[] = [
  free('none'),
  free('glasses'),
  free('cap'),
  streak(3, 'headband'),
  streak(7, 'headphones'),
  streak(14, 'flower'),
  streak(30, 'halo'),
  plus('crown'),
  plus('shades'),
  plus('star'),
];

export const PARTS: Record<PartId, Choice[]> = { skin: SKIN, hair: HAIR, hairColor: HAIR_COLOR, top: TOP, bg: BG, extra: EXTRA };
export const PART_ORDER: PartId[] = ['skin', 'hair', 'hairColor', 'top', 'extra', 'bg'];

export type Avatar = Record<PartId, string>;

export function choiceOf(part: PartId, id: string): Choice {
  return PARTS[part].find((c) => c.id === id) ?? (PARTS[part][0] as Choice);
}

export function isOpen(need: Need, o: { bestStreak: number; isPlus: boolean }): boolean {
  if (!need) return true;
  if ('plus' in need) return o.isPlus;
  return o.bestStreak >= need.streak;
}

/** A random avatar from the free parts. Every skin tone and hair is equally likely. */
export function randomAvatar(rand: () => number = Math.random): Avatar {
  const pick = (part: PartId) => {
    const open = PARTS[part].filter((c) => c.need === null);
    return (open[Math.floor(rand() * open.length)] as Choice).id;
  };
  return { skin: pick('skin'), hair: pick('hair'), hairColor: pick('hairColor'), top: pick('top'), bg: pick('bg'), extra: rand() < 0.25 ? 'glasses' : 'none' };
}

export function parseAvatar(text: string | null): Avatar | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text) as Partial<Avatar>;
    if (PART_ORDER.every((p) => typeof v[p] === 'string')) return v as Avatar;
  } catch {
    // A broken value means a fresh avatar.
  }
  return null;
}

/** Darker version of a color, for shading. */
function shade(hex: string, amount = 0.22): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.round(c * (1 - amount)));
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

type Grid = string[][];

const set = (g: Grid, x: number, y: number, c: string) => {
  if (y >= 0 && y < AVATAR_GRID && x >= 0 && x < AVATAR_GRID) (g[y] as string[])[x] = c;
};
const row = (g: Grid, y: number, a: number, b: number, c: string) => {
  for (let x = a; x <= b; x++) set(g, x, y, c);
};

/** The avatar as characters: b bg, k skin, K skin shade, h hair, H hair shade, s top, S top shade, e eyes, m mouth, a/A/w extras. */
export function avatarCells(av: Avatar): Grid {
  const g: Grid = Array.from({ length: AVATAR_GRID }, () => Array<string>(AVATAR_GRID).fill('b'));
  const hair = av.hair;

  // Hair that falls behind the head and shoulders.
  if (hair === 'long') for (let y = 4; y <= 12; y++) row(g, y, 4, 11, 'h');
  if (hair === 'curly') {
    for (let y = 1; y <= 8; y++) for (let x = 2; x <= 13; x++) if ((x - 7.5) ** 2 / 36 + (y - 4.8) ** 2 / 15 <= 1) set(g, x, y, (x + y) % 3 === 0 ? 'H' : 'h');
  }

  // Shoulders and neck.
  row(g, 12, 3, 12, 's');
  for (let y = 13; y < AVATAR_GRID; y++) row(g, y, 2, 13, 's');
  row(g, 12, 3, 3, 'S');
  row(g, 12, 12, 12, 'S');
  for (let y = 13; y < AVATAR_GRID; y++) {
    set(g, 2, y, 'S');
    set(g, 13, y, 'S');
  }
  row(g, 10, 7, 8, 'K');
  row(g, 11, 7, 8, 'K');
  row(g, 12, 6, 9, 'k');

  // Head, ears, face.
  row(g, 3, 6, 9, 'k');
  for (let y = 4; y <= 9; y++) row(g, y, 5, 10, 'k');
  row(g, 10, 6, 9, 'k');
  for (let y = 4; y <= 9; y++) set(g, 10, y, 'K');
  row(g, 10, 9, 9, 'K');
  set(g, 4, 6, 'k');
  set(g, 4, 7, 'K');
  set(g, 11, 6, 'K');
  set(g, 11, 7, 'K');
  set(g, 6, 6, 'e');
  set(g, 9, 6, 'e');
  row(g, 8, 7, 8, 'm');

  // Hair on top of the head.
  switch (hair) {
    case 'short':
      row(g, 2, 6, 9, 'h');
      row(g, 3, 5, 10, 'h');
      set(g, 5, 4, 'h');
      set(g, 10, 4, 'H');
      row(g, 4, 6, 7, 'h');
      break;
    case 'long':
      row(g, 2, 6, 9, 'h');
      row(g, 3, 5, 10, 'h');
      row(g, 4, 5, 8, 'h');
      for (let y = 5; y <= 10; y++) {
        set(g, 4, y, 'h');
        set(g, 11, y, 'H');
      }
      break;
    case 'curly':
      row(g, 3, 5, 10, 'h');
      set(g, 5, 4, 'H');
      set(g, 10, 4, 'H');
      break;
    case 'bun':
      row(g, 0, 7, 8, 'H');
      row(g, 1, 6, 9, 'h');
      row(g, 2, 6, 9, 'h');
      row(g, 3, 5, 10, 'h');
      set(g, 5, 4, 'h');
      set(g, 10, 4, 'H');
      break;
    case 'buzz':
      row(g, 3, 6, 9, 'H');
      set(g, 5, 4, 'H');
      set(g, 10, 4, 'H');
      break;
    case 'wrap':
      row(g, 1, 6, 9, 'h');
      row(g, 2, 5, 10, 'h');
      row(g, 3, 4, 11, 'h');
      for (let y = 4; y <= 11; y++) {
        row(g, y, 3, 4, 'h');
        row(g, y, 11, 12, 'H');
        set(g, 5, y, 'h');
        set(g, 10, y, 'H');
      }
      row(g, 4, 6, 9, 'h');
      row(g, 11, 3, 6, 'h');
      row(g, 11, 9, 12, 'H');
      row(g, 12, 4, 11, 'h');
      break;
    case 'spiky':
      row(g, 3, 5, 10, 'h');
      for (const x of [5, 7, 9]) {
        set(g, x, 2, 'h');
        set(g, x, 1, 'H');
      }
      row(g, 2, 6, 10, 'h');
      set(g, 5, 4, 'h');
      set(g, 10, 4, 'H');
      break;
    case 'mohawk':
      for (let y = 0; y <= 3; y++) row(g, y, 7, 8, y % 2 ? 'H' : 'h');
      set(g, 5, 4, 'H');
      set(g, 10, 4, 'H');
      break;
    default:
      break;
  }

  // Extras.
  switch (av.extra) {
    case 'glasses':
      row(g, 6, 5, 10, 'A');
      set(g, 6, 6, 'w');
      set(g, 9, 6, 'w');
      row(g, 5, 5, 6, 'A');
      row(g, 5, 9, 10, 'A');
      break;
    case 'shades':
      row(g, 5, 5, 10, 'A');
      row(g, 6, 5, 7, 'A');
      row(g, 6, 8, 10, 'A');
      set(g, 6, 5, 'w');
      break;
    case 'cap':
      row(g, 1, 6, 9, 'a');
      row(g, 2, 5, 10, 'a');
      row(g, 3, 5, 12, 'A');
      break;
    case 'headband':
      row(g, 3, 5, 10, 'a');
      set(g, 4, 3, 'a');
      set(g, 11, 3, 'A');
      break;
    case 'headphones':
      row(g, 1, 6, 9, 'A');
      set(g, 5, 2, 'A');
      set(g, 10, 2, 'A');
      for (let y = 3; y <= 4; y++) {
        set(g, 4, y, 'A');
        set(g, 11, y, 'A');
      }
      for (let y = 5; y <= 7; y++) {
        row(g, y, 3, 4, 'a');
        row(g, y, 11, 12, 'a');
      }
      break;
    case 'flower':
      set(g, 11, 2, 'a');
      set(g, 10, 3, 'a');
      set(g, 12, 3, 'a');
      set(g, 11, 4, 'a');
      set(g, 11, 3, 'w');
      break;
    case 'halo':
      row(g, 0, 5, 10, 'a');
      set(g, 4, 1, 'a');
      set(g, 11, 1, 'a');
      row(g, 1, 5, 10, 'b');
      break;
    case 'crown':
      row(g, 2, 5, 10, 'a');
      row(g, 1, 5, 10, 'a');
      for (const x of [5, 7, 8, 10]) set(g, x, 0, 'a');
      set(g, 7, 1, 'w');
      row(g, 2, 5, 10, 'A');
      break;
    case 'star':
      set(g, 11, 2, 'a');
      row(g, 3, 10, 12, 'a');
      set(g, 11, 4, 'a');
      set(g, 11, 3, 'w');
      break;
    default:
      break;
  }
  return g;
}

/** Colors of the extras. */
const EXTRA_COLORS: Record<string, [string, string]> = {
  glasses: ['#3c4450', '#3c4450'],
  shades: ['#1f2430', '#1f2430'],
  cap: ['#ef4646', '#b82e2e'],
  headband: ['#ff6fae', '#d94f8c'],
  headphones: ['#4a8bff', '#2a3570'],
  flower: ['#ff8fc3', '#ff8fc3'],
  halo: ['#ffd84a', '#ffd84a'],
  crown: ['#ffc233', '#d99c00'],
  star: ['#ffc233', '#d99c00'],
};

export function avatarLayers(av: Avatar): PixelLayer[] {
  const skin = choiceOf('skin', av.skin).color as string;
  const hairColor = choiceOf('hairColor', av.hairColor).color as string;
  const top = choiceOf('top', av.top).color as string;
  const bg = choiceOf('bg', av.bg).color as string;
  const [a, A] = EXTRA_COLORS[av.extra] ?? ['#000000', '#000000'];
  const palette: Record<string, string> = {
    b: bg,
    k: skin,
    K: shade(skin, 0.14),
    h: hairColor,
    H: shade(hairColor, 0.25),
    s: top,
    S: shade(top, 0.2),
    e: '#1d1d24',
    m: shade(skin, 0.35),
    a,
    A,
    w: '#ffffff',
  };
  return spriteLayers(avatarCells(av).map((r) => r.join('')), palette);
}
