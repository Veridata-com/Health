/**
 * Opens the Plus page. `source` says where the tap came from, for the page
 * and later for measuring; `headline` is what the user wanted to see.
 * `peek` names the hidden number that was tapped, so a free user can Peek
 * at it with Drops instead.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';

export interface PaywallRequest {
  source: string;
  headline: string;
  peek?: string;
}

export function openPaywall({ source, headline, peek }: PaywallRequest): void {
  router.push({ pathname: '/paywall', params: peek ? { source, headline, peek } : { source, headline } } as Href);
}

/** The key a hidden number is peeked under: where it shows and what it is. */
export function peekKey(source: string, headline: string): string {
  return `${source}:${headline}`;
}
