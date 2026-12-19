import { jobs } from '@/theme';
import type { GameIconDef, Tone } from './gameIconPaths';

/** The colors for each tone of an icon; muted icons are grey. */
export function toneColors(def: GameIconDef, muted: boolean): Record<Tone, string> {
  const j = jobs[muted ? 'locked' : def.job];
  return { fill: j.fill, lip: j.lip, inner: muted ? jobs.locked.tint : (def.inner ?? j.tint), white: '#ffffff' };
}
