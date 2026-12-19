/**
 * The website's language. Pages under /es are Spanish. Elsewhere the last
 * choice made with the language switch wins, then the browser's language.
 * Links keep the visitor in their language.
 */
import appEn from '@/i18n/locales/en.json';
import appEs from '@/i18n/locales/es.json';
import { SITE_STRINGS } from './strings';

export type Lang = 'en' | 'es';

const KEY = 'nunio.lang';

function saved(): Lang | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'en' || v === 'es' ? v : null;
  } catch {
    return null;
  }
}

function detect(): Lang {
  if (typeof location === 'undefined') return 'en';
  if (/^\/es(\/|$)/.test(location.pathname)) return 'es';
  const choice = saved();
  if (choice) return choice;
  const browser = typeof navigator !== 'undefined' ? (navigator.languages?.[0] ?? navigator.language ?? '') : '';
  return browser.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export const lang: Lang = detect();

/** The website's own words in the page's language. */
export const S = SITE_STRINGS[lang];

/** The app's string table in the page's language, for the quiz and report. */
export const APP_STRINGS: typeof appEn = lang === 'es' ? appEs : appEn;

/** The locale for numbers. */
export const LOCALE = lang === 'es' ? 'es-ES' : 'en-US';

/** A site path in the page's language: /quiz becomes /es/quiz in Spanish. */
export function href(path: string): string {
  if (lang !== 'es') return path;
  return path === '/' ? '/es' : `/es${path}`;
}

/** The same page in the other language, and remembers the choice. */
export function switchLanguage(): void {
  const to: Lang = lang === 'es' ? 'en' : 'es';
  try {
    localStorage.setItem(KEY, to);
  } catch {
    // Private mode: the link still works for this visit.
  }
  const bare = location.pathname.replace(/^\/es(?=\/|$)/, '') || '/';
  location.href = (to === 'es' ? (bare === '/' ? '/es' : `/es${bare}`) : bare) + location.search + location.hash;
}

/** A number with a fixed count of decimals, in the page's style. */
export function num(n: number, digits = 0): string {
  return new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/** Sets the page's language and title once it loads. */
export function applyDocumentLanguage(title: string): void {
  document.documentElement.lang = lang;
  document.title = title;
}
