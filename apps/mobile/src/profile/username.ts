/**
 * Usernames: the rules, a small word filter and suggestions from the quiz
 * answers. Pure, so it runs in tests and in the web build alike.
 */

export const MIN_LENGTH = 3;
export const MAX_LENGTH = 20;

export type UsernameProblem = 'short' | 'long' | 'chars' | 'blocked';

/** The name as it is saved: trimmed and in one Unicode form, so é is one letter. */
export function cleanUsername(raw: string): string {
  return raw.trim().normalize('NFC');
}

/** What is wrong with a name, or null when it can be used. */
export function usernameProblem(raw: string): UsernameProblem | null {
  const name = cleanUsername(raw);
  const length = [...name].length;
  if (length < MIN_LENGTH) return 'short';
  if (length > MAX_LENGTH) return 'long';
  // Letters of any alphabet with their accents, digits and underscores.
  if (!/^[\p{L}\p{M}0-9_]+$/u.test(name)) return 'chars';
  if (isBlocked(name)) return 'blocked';
  return null;
}

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

/**
 * Blocked anywhere in the name. These stems almost never sit inside an
 * ordinary word or name, so a match inside a longer name still counts.
 */
const ANYWHERE = [
  'fuck', 'cunt', 'shit', 'bitch', 'whore', 'twat', 'nigger', 'nigga', 'faggot', 'retard', 'hitler',
  'kanker', 'tyfus', 'klootzak', 'mongool', 'flikker', 'nikker', 'godver',
  'mierda', 'pendej', 'cabron', 'maricon', 'gilipoll', 'hijueput', 'hijodeput', 'malparid', 'chingad', 'culero',
];

/**
 * Blocked only as a whole part of the name (split at underscores, digits and
 * capitals), with a common ending. Inside other words they are innocent:
 * Cassandra, Dickens, Peacock, Cumberland, Assen, catering, hoera, Lulu.
 * The trade-off: "Dick" on its own is refused, and a lower-case run such as
 * "bigdick" gets through. A name like that can still be changed later.
 */
const WHOLE_PART = [
  'ass', 'dick', 'cock', 'piss', 'tits', 'cum', 'fag', 'slut', 'wank', 'porn', 'nazi',
  'kut', 'lul', 'hoer', 'tering', 'pik', 'slet',
  'puta', 'puto', 'polla', 'verga', 'culo', 'zorra', 'joder',
];
const ENDINGS = '(?:s|es|er|ers|y|ie|je)?';

/** Innocent words that contain an ANYWHERE stem; taken out before the check. */
const ALLOWED = ['scunthorpe', 'shiitake', 'yoshit', 'toshit'];

/** A stem as a pattern where each letter may repeat, so "fuuuck" still matches. */
const loose = (stem: string) => [...stem].map((c) => `${c}+`).join('');
const ANYWHERE_RE = new RegExp(ANYWHERE.map(loose).join('|'));
const WHOLE_PART_RE = new RegExp(`^(?:${WHOLE_PART.map(loose).join('|')})${ENDINGS}$`);

/** Accents off and look-alike digits and signs read as the letters they stand for. */
function deLeet(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[013457@$]/g, (c) => LEET[c] as string);
}

/** True when the name holds a slur or a swear word, in English, Dutch or Spanish. */
export function isBlocked(name: string): boolean {
  const plain = deLeet(name);
  let letters = plain.toLowerCase().replace(/[^a-z]/g, '');
  for (const ok of ALLOWED) letters = letters.split(ok).join(' ');
  if (ANYWHERE_RE.test(letters)) return true;
  const parts = plain
    .split(/[^\p{L}]+|(?<=\p{Ll})(?=\p{Lu})/u)
    .map((p) => p.toLowerCase())
    .filter(Boolean);
  return parts.some((p) => WHOLE_PART_RE.test(p));
}

/** Word lists for suggestions, per theme: a first half and a second half. */
export type Theme = 'sleep' | 'steps' | 'greens' | 'calm';
export type SuggestionWords = Record<Theme, { first: string[]; second: string[] }>;

/** The answers the suggestions look at; any quiz answers fit. */
type Answers = Record<string, number | string | undefined>;

/** Themes that fit the answers, best first; calm fits everyone. */
export function themesFor(a: Answers): Theme[] {
  const out: Theme[] = [];
  if (typeof a.sleepHours === 'number' && a.sleepHours >= 7 && a.sleepHours <= 9) out.push('sleep');
  if (typeof a.walkingDays === 'number' && a.walkingDays >= 4) out.push('steps');
  if (a.fruitVeg === '>=5') out.push('greens');
  return out;
}

/** A small seeded random generator (mulberry32), so the same seed gives the same names. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable number for a set of answers. */
export function seedFor(a: Answers): number {
  const text = Object.keys(a)
    .sort()
    .map((k) => `${k}=${a[k]}`)
    .join('&');
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Three different names that pass the rules: up to two from the themes the
 * answers fit, the rest calm animal names with a number. The roll gives a
 * new set for the dice button.
 */
export function suggestUsernames(a: Answers, words: SuggestionWords, roll = 0): string[] {
  const next = random(seedFor(a) + roll * 7919);
  const pick = (list: string[]) => list[Math.floor(next() * list.length)] ?? '';
  const fitting = themesFor(a);
  // Rolling again rotates which themes lead, so the dice also changes the mix.
  const start = fitting.length ? roll % fitting.length : 0;
  const themes: Theme[] = [...fitting.slice(start), ...fitting.slice(0, start)].slice(0, 2);
  while (themes.length < 3) themes.push('calm');
  const out: string[] = [];
  const used: string[] = [];
  for (const theme of themes) {
    for (let tries = 0; tries < 20; tries++) {
      const w = words[theme];
      const second = pick(w.second);
      const name = `${pick(w.first)}${second}${10 + Math.floor(next() * 90)}`;
      // Each animal once, so the three feel different.
      if (!used.includes(second) && usernameProblem(name) === null) {
        out.push(name);
        used.push(second);
        break;
      }
    }
  }
  return out;
}
