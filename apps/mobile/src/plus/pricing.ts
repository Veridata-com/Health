/**
 * The two Plus plans and how their prices are written. Prices come from
 * the store; without one (dev builds, no key) the spec's US dollar prices
 * stand in so the page can be seen.
 */

export type PlanId = 'yearly' | 'monthly';

export interface Plan {
  id: PlanId;
  /** The billed amount for one period. */
  price: number;
  /** The store's own text for it, e.g. "$59.99". */
  priceString: string;
  currency: string;
  /** A first period at a lower price, if the store offers one. */
  intro: { price: number; priceString: string } | null;
}

/** The spec's prices, for when no store is set up. */
export const FALLBACK_PLANS: Record<PlanId, Plan> = {
  yearly: { id: 'yearly', price: 59.99, priceString: '$59.99', currency: 'USD', intro: null },
  monthly: { id: 'monthly', price: 9.99, priceString: '$9.99', currency: 'USD', intro: { price: 0.99, priceString: '$0.99' } },
};

/** A price in a currency, in the language's style. */
export function money(value: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

/** The yearly price per week, rounded down to the cent so it never reads higher than it is. */
export function weeklyPrice(yearly: Plan): number {
  return Math.floor((yearly.price / 52) * 100) / 100;
}

/** How much the yearly plan saves against twelve months, in whole percent. */
export function yearlySaving(yearly: Plan, monthly: Plan): number {
  if (monthly.price <= 0) return 0;
  return Math.max(0, Math.round((1 - yearly.price / (monthly.price * 12)) * 100));
}
