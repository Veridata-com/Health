/**
 * Keeps a folder out of iCloud and device backups. iOS only; Android turns
 * backups off for the whole app with allowBackup false in app.json.
 */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<{ exclude(path: string): boolean }>('BackupExclusion') : null;

/** True when the folder is excluded, or when the platform needs no per-folder flag. */
export function excludeFromBackup(path: string): boolean {
  if (Platform.OS !== 'ios') return true;
  if (!native) throw new Error('BackupExclusion native module is missing from this build');
  return native.exclude(path);
}
