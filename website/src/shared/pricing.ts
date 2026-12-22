/**
 * The report's price. Visitors who live in a euro country pay €4.99, so
 * checkout can offer iDEAL, Wero, Bancontact and other euro-only methods;
 * everyone else pays $4.99. The country is the one picked in the quiz, so
 * the page and checkout always agree.
 */
export const PRICE_CENTS = 499;

const EURO = new Set(['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK']);

export function currencyFor(country: string | undefined): 'eur' | 'usd' {
  return country && EURO.has(country.toUpperCase()) ? 'eur' : 'usd';
}
