/**
 * The web version is the free quiz and results only (spec: Web). Tracking,
 * reminders and backups are phone features; the local dev server shows them
 * too, so they can be tried in a browser.
 */
import { Platform } from 'react-native';

export const TRACKING = Platform.OS !== 'web' || __DEV__;
