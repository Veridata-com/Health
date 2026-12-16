/**
 * Opens the Plus page. `source` says where the tap came from, for the page
 * and later for measuring; `headline` is what the user wanted to see.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';

export interface PaywallRequest {
  source: string;
  headline: string;
}

export function openPaywall({ source, headline }: PaywallRequest): void {
  router.push({ pathname: '/paywall', params: { source, headline } } as Href);
}
