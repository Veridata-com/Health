#!/usr/bin/env node
/**
 * Release check, run before an App Store or Play build (for example as an
 * EAS pre-build step): fails when the build has no RevenueCat key. Without
 * one the Plus page can show no prices and sell nothing, which App Review
 * rejects as an incomplete app (guidelines 2.1 and 3.1.2).
 *
 * Run: node scripts/release-check.mjs ios|android
 */
const platform = process.argv[2] ?? 'ios';
const name = platform === 'android' ? 'EXPO_PUBLIC_RC_ANDROID_KEY' : 'EXPO_PUBLIC_RC_IOS_KEY';
const failures = [];
if (!process.env[name]) failures.push(`${name} is not set, so the Plus page would sell nothing.`);
const privacy = process.env.EXPO_PUBLIC_PRIVACY_URL;
if (privacy && !/^https:\/\//.test(privacy)) failures.push(`EXPO_PUBLIC_PRIVACY_URL must be an https address, not ${privacy}.`);
if (failures.length) {
  console.error(`Release check failed for ${platform}:\n${failures.map((f) => `  ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`Release check passed for ${platform}.`);
