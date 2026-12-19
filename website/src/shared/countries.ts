/**
 * The app's country list for the browser. The server loads the data behind
 * each country; the browser only needs names and flags.
 */
export const COUNTRIES = ["AR","AT","BE","BG","BR","CA","CN","CY","CZ","DE","DK","EE","EL","ES","FI","FR","HR","HU","IE","IN","IT","JP","LT","LU","LV","MT","MX","NL","PL","PT","RO","SE","SI","SK","UK","US","XX"] as const;
export type Country = (typeof COUNTRIES)[number];

/** Codes the app uses that differ from ISO 3166 for flags. */
const ISO: Partial<Record<Country, string>> = { EL: 'GR', UK: 'GB' };

export function flagOf(c: string): string {
  if (c === 'XX') return '\u{1F30D}';
  const iso = ISO[c as Country] ?? c;
  return String.fromCodePoint(...[...iso].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

/** The app country for a visitor's ISO country, to preselect it. */
export function appCountryFor(iso: string | null | undefined): Country | null {
  if (!iso) return null;
  const up = iso.toUpperCase();
  const code = up === 'GR' ? 'EL' : up === 'GB' ? 'UK' : up;
  return code !== 'XX' && (COUNTRIES as readonly string[]).includes(code) ? (code as Country) : null;
}
