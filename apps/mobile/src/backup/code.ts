/**
 * The recovery code lives in the secure keystore on this phone only, so the
 * person can see it again in Settings. Every backup from this phone uses it.
 */
import * as SecureStore from 'expo-secure-store';
import { newRecoveryCode } from './crypto';

const NAME = 'vitalic.backup.code';
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export async function recoveryCode(): Promise<string> {
  const existing = await SecureStore.getItemAsync(NAME, OPTIONS);
  if (existing) return existing;
  const code = newRecoveryCode();
  await SecureStore.setItemAsync(NAME, code, OPTIONS);
  return code;
}

/** After a restore the phone keeps the code that opened the backup. */
export async function keepRecoveryCode(code: string): Promise<void> {
  await SecureStore.setItemAsync(NAME, code, OPTIONS);
}

export async function forgetRecoveryCode(): Promise<void> {
  await SecureStore.deleteItemAsync(NAME, OPTIONS);
}
