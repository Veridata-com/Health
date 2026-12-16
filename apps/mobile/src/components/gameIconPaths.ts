/**
 * Filled two-tone icons for the game parts of the app: streak, points,
 * Drops, years, freezes, chests, leagues, locks and Plus. Each icon is a
 * stack of layers on a 24 point grid. A layer is filled or stroked with one
 * of the icon's tones: its job's fill, the darker lip for the outline, a
 * second inner tone, or white for the small highlight.
 */
import type { JobId } from '@/theme';

export type Tone = 'fill' | 'lip' | 'inner' | 'white';

export interface Layer {
  d: string;
  fill?: Tone;
  stroke?: Tone;
  width?: number;
}

export interface GameIconDef {
  /** The job whose colors the icon wears. */
  job: JobId;
  /** The inner tone, where the icon has one. */
  inner?: string;
  layers: Layer[];
}

const FLAME = 'M12 21.5c-4.1 0-7-2.8-7-6.7c0-3.6 2.8-5.9 4.5-9.3c.6 2.2 1.8 3.5 3.2 4.1c.4-1.8 1.2-3.4 2.4-4.7C17.2 7.6 19 10.8 19 14.8c0 3.9-2.9 6.7-7 6.7Z';

export const GAME_ICONS = {
  flame: {
    job: 'streak',
    inner: '#ffc233',
    layers: [
      { d: FLAME, fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M12 19.6c-1.9 0-3.2-1.3-3.2-3c0-1.7 1.2-2.7 2.1-4.3c.5 1.2 1.2 1.8 2.1 2.1c.2-.9.6-1.6 1.1-2.1c1 1.3 1.6 2.6 1.6 4.3c0 1.7-1.6 3-3.7 3Z', fill: 'inner' },
    ],
  },
  bolt: {
    job: 'points',
    layers: [
      { d: 'M13.8 2L4.5 13.6H11.2L10.2 22L19.5 10.2H12.8Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M12.2 5.2L8.4 10.2', stroke: 'white', width: 1.6 },
    ],
  },
  drop: {
    job: 'drops',
    layers: [
      { d: 'M12 2.5C12 2.5 5 10.2 5 14.8A7 7 0 0 0 19 14.8C19 10.2 12 2.5 12 2.5Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M8.6 14.4c0 1.6 .9 2.9 2.3 3.4', stroke: 'white', width: 1.6 },
    ],
  },
  hourglass: {
    job: 'plus',
    inner: '#ffd0e4',
    layers: [
      { d: 'M6 2.5H18V5H16.9C16.9 8.3 14.6 10.2 13.4 12C14.6 13.8 16.9 15.7 16.9 19H18V21.5H6V19H7.1C7.1 15.7 9.4 13.8 10.6 12C9.4 10.2 7.1 8.3 7.1 5H6Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M9.2 19C9.2 17 11 15.6 12 14.4C13 15.6 14.8 17 14.8 19Z', fill: 'inner' },
      { d: 'M10 7.6H14C13.6 8.6 12.6 9.4 12 10.2C11.4 9.4 10.4 8.6 10 7.6Z', fill: 'inner' },
    ],
  },
  freeze: {
    job: 'freeze',
    layers: [
      { d: 'M12 2.5L20 5.5V11.5C20 16.5 16.5 20.3 12 21.5C7.5 20.3 4 16.5 4 11.5V5.5Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M12 7V17M7.7 9.5L16.3 14.5M16.3 9.5L7.7 14.5', stroke: 'white', width: 1.8 },
    ],
  },
  chest: {
    job: 'points',
    inner: '#b86a1f',
    layers: [
      { d: 'M3.5 10H20.5V19.5A1.5 1.5 0 0 1 19 21H5A1.5 1.5 0 0 1 3.5 19.5Z', fill: 'inner', stroke: 'lip', width: 1.6 },
      { d: 'M3.5 10V7.5A3.5 3.5 0 0 1 7 4H17A3.5 3.5 0 0 1 20.5 7.5V10Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M10.3 8.5H13.7V13.5H10.3Z', fill: 'fill', stroke: 'lip', width: 1.2 },
    ],
  },
  crown: {
    job: 'points',
    layers: [
      { d: 'M3 8L7.6 12.2L12 4.5L16.4 12.2L21 8L19 19.5H5Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M6.5 16.5H17.5', stroke: 'lip', width: 1.4 },
    ],
  },
  lock: {
    job: 'locked',
    layers: [
      { d: 'M8 11V8a4 4 0 0 1 8 0v3', stroke: 'lip', width: 2.4 },
      { d: 'M5.5 10.5H18.5A1.5 1.5 0 0 1 20 12V19.5A1.5 1.5 0 0 1 18.5 21H5.5A1.5 1.5 0 0 1 4 19.5V12A1.5 1.5 0 0 1 5.5 10.5Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M12 14.2V17.2', stroke: 'lip', width: 2 },
    ],
  },
  plus: {
    job: 'plus',
    layers: [
      { d: 'M12 2.5L14.4 4.3L17.4 4.2L18.3 7L20.8 8.7L19.8 11.5L20.8 14.3L18.3 16L17.4 18.8L14.4 18.7L12 20.5L9.6 18.7L6.6 18.8L5.7 16L3.2 14.3L4.2 11.5L3.2 8.7L5.7 7L6.6 4.2L9.6 4.3Z', fill: 'fill', stroke: 'lip', width: 1.4 },
      { d: 'M12 7.8V15.2M8.3 11.5H15.7', stroke: 'white', width: 2.4 },
    ],
  },
  check: {
    job: 'primary',
    layers: [
      { d: 'M12 2.5a9.5 9.5 0 1 0 0 19a9.5 9.5 0 1 0 0-19Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M7.6 12.3L10.6 15.2L16.4 8.9', stroke: 'white', width: 2.4 },
    ],
  },
  star: {
    job: 'points',
    layers: [
      { d: 'M12 2.8L14.8 8.6L21.1 9.4L16.5 13.8L17.7 20.1L12 17L6.3 20.1L7.5 13.8L2.9 9.4L9.2 8.6Z', fill: 'fill', stroke: 'lip', width: 1.6 },
      { d: 'M10.4 9.6L11.4 7.6', stroke: 'white', width: 1.6 },
    ],
  },
} as const satisfies Record<string, GameIconDef>;

export type GameIconName = keyof typeof GAME_ICONS;
