/**
 * Seeded random numbers. The same seed always gives the same stream, so the
 * same answers always give the same result.
 */

/** 32-bit FNV-1a hash of a string. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Stable JSON: object keys sorted, so equal answers hash equally. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Standard normal. */
  normal(): number;
}

/** Mulberry32 generator with a Box-Muller normal. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  let spare: number | null = null;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = (): number => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u === 0) u = next();
    const v = next();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  return { next, normal };
}

const Z_BY_LEVEL: Record<number, number> = { 90: 1.6448536, 95: 1.959964, 99: 2.5758293 };

/** Standard deviation of ln RR implied by a reported interval (95% unless stated). */
export function logSd(low: number, high: number, ciLevel = 95): number {
  const z = Z_BY_LEVEL[ciLevel];
  if (z === undefined) throw new Error(`Unsupported interval level ${ciLevel}`);
  return (Math.log(high) - Math.log(low)) / (2 * z);
}

/** Pick a key from a weight map using a uniform draw u in [0, 1). */
export function pickWeighted(weights: Record<string, number>, u: number): string {
  const keys = Object.keys(weights);
  let total = 0;
  for (const k of keys) total += weights[k] ?? 0;
  let acc = 0;
  const target = u * total;
  for (const k of keys) {
    acc += weights[k] ?? 0;
    if (target < acc) return k;
  }
  const last = keys[keys.length - 1];
  if (last === undefined) throw new Error('pickWeighted needs at least one key');
  return last;
}
