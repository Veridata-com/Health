/**
 * All interface text lives in the English and Dutch string files. Components
 * never hold text of their own; they call t() with a key.
 */
import { getLocales } from 'expo-localization';
import en from './locales/en.json';
import nl from './locales/nl.json';

export type Language = 'en' | 'nl';
type Strings = typeof en;
const tables: Record<Language, Strings> = { en, nl };

let current: Language = deviceLanguage();

export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'nl' ? 'nl' : 'en';
}

export function setLanguage(language: Language): void {
  current = language;
}

export function language(): Language {
  return current;
}

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never;
type Paths<T> = T extends string ? never : { [K in keyof T]: T[K] extends string ? K : Join<K, Paths<T[K]>> }[keyof T];
export type StringKey = Paths<Strings>;

function lookup(table: unknown, key: string): string | undefined {
  let node: unknown = table;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Text for a key in the current language, with {name} values filled in. */
export function t(key: StringKey, values: Record<string, string | number> = {}): string {
  const text = lookup(tables[current], key) ?? lookup(tables.en, key);
  if (text === undefined) throw new Error(`Missing string ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`));
}

/** A number in the current language's style, with a fixed number of decimals. */
export function num(value: number, digits = 0): string {
  return new Intl.NumberFormat(current === 'nl' ? 'nl-NL' : 'en-GB', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}
