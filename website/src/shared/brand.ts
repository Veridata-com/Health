/** Brand colours and Nunio's palette, read from the app's design tokens. */
import tokens from '@vitalic/design/tokens.json';
import type { NunioPalette } from '@/brand/nunio';
import { LOCALE, S } from './i18n';
import { currencyFor, PRICE_CENTS } from './pricing';

export const brand = Object.fromEntries(Object.entries(tokens.brand).map(([k, v]) => [k, v.hex])) as Record<keyof typeof tokens.brand, string>;
export const chapterColors = Object.fromEntries(tokens.chapters.map((c) => [c.id, c.hex])) as Record<string, string>;
export const chapterVivid = Object.fromEntries(tokens.chapters.map((c) => [c.id, c.vivid.hex])) as Record<string, string>;
export const chapterOrder = tokens.chapters.map((c) => c.id);

export const nunioPalette: NunioPalette = {
  plates: chapterOrder.map((id) => chapterVivid[id] as string),
  sand: brand.sand,
  sandLip: brand.sandLip,
  night: brand.night,
  white: '#ffffff',
};

export const SITE_URL = 'trynunio.app';
export const INSTAGRAM_URL = 'https://www.instagram.com/trynunio/';
export const INSTAGRAM_HANDLE = '@trynunio';
export const SUPPORT_EMAIL = 'support@trynunio.app';
export const SUPPORT_URL = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Nunio')}`;
export const LAUNCH = S.launch;
/** The report's price as shown to someone living in this country. */
export const priceFor = (country: string | undefined) =>
  new Intl.NumberFormat(LOCALE, { style: 'currency', currency: currencyFor(country).toUpperCase() }).format(PRICE_CENTS / 100);
