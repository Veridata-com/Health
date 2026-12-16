/**
 * Country list as people see it: a flag in front of each name, sorted by
 * name in the current language, with "Other country" last.
 */
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { COUNTRIES } from './registry';
import type { Country } from './registry';

/** Codes the app uses that differ from the ISO code a flag is built from. */
const ISO: Record<string, string> = { EL: 'GR', UK: 'GB' };

/** Emoji flag from two regional indicator letters; a globe for "Other". */
export function flag(code: string): string {
  if (code === 'XX') return '🌍';
  const iso = ISO[code] ?? code;
  return String.fromCodePoint(...[...iso].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export const countryName = (code: string): string => t(`countries.${code}` as StringKey);

/** "🇳🇱 Netherlands" */
export const countryLabel = (code: string): string => `${flag(code)} ${countryName(code)}`;

export function countryOptions(): { value: Country; label: string }[] {
  return COUNTRIES.map((c) => ({ value: c, label: countryLabel(c) })).sort((a, b) =>
    a.value === 'XX' ? 1 : b.value === 'XX' ? -1 : countryName(a.value).localeCompare(countryName(b.value)),
  );
}
