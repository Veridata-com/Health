/** The web version stores nothing: the code lives in memory for this tab only. */
import { newRecoveryCode } from './crypto';

let code: string | null = null;

export async function recoveryCode(): Promise<string> {
  code ??= newRecoveryCode();
  return code;
}

export async function keepRecoveryCode(next: string): Promise<void> {
  code = next;
}

export async function forgetRecoveryCode(): Promise<void> {
  code = null;
}
