/**
 * Where the privacy policy and the terms of use live. App Review guideline
 * 5.1.1(i) asks for the privacy policy to be easy to reach inside the app,
 * so the consent screen, Settings and the Plus page all link to it. A build
 * can point elsewhere with EXPO_PUBLIC_PRIVACY_URL and EXPO_PUBLIC_TERMS_URL.
 */
import * as WebBrowser from 'expo-web-browser';
import { language } from '@/i18n';

const SITE = 'https://trynunio.app';

/** The policy on the website, in the app's language where the site has it. */
export function privacyUrl(): string {
  return process.env.EXPO_PUBLIC_PRIVACY_URL ?? (language() === 'es' ? `${SITE}/es/privacy` : `${SITE}/privacy`);
}

/** Apple's standard licence, unless the build names its own terms. */
export function termsUrl(): string {
  return process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
}

export const openPrivacy = () => WebBrowser.openBrowserAsync(privacyUrl());
export const openTerms = () => WebBrowser.openBrowserAsync(termsUrl());
