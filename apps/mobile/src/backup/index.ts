/**
 * Backup and restore. The backup is one encrypted file that the person keeps
 * wherever they like; the recovery code opens it on a new or reset phone.
 * Nothing goes to a server and the database itself stays out of cloud backups.
 */
import { t } from '@/i18n';
import { giveConsent } from '@/storage/consent';
import { store } from '@/storage/db';
import { dayKey } from '@/tracking/habits';
import { keepRecoveryCode, recoveryCode } from './code';
import { backupFileName, normalizeCode, openBackup, sealBackup } from './crypto';
import { saveBackupFile } from './file';

export { BackupError, formatCode, isCodeShaped } from './crypto';
export { forgetRecoveryCode, recoveryCode } from './code';
export { pickBackupFile } from './file';

/** Writes the backup file and hands it to the share sheet. */
export async function makeBackup(): Promise<void> {
  const data = await store.exportAll();
  const text = await sealBackup(data, await recoveryCode());
  const done = await saveBackupFile(backupFileName(dayKey(new Date())), text, t('backup.shareTitle'));
  if (done) await store.setSetting('lastBackup', new Date().toISOString());
}

/**
 * Replaces everything on this phone with the backup. The consent given on
 * this install is recorded again after the import.
 */
export async function restoreBackup(text: string, code: string): Promise<void> {
  const data = await openBackup(text, code);
  await store.importAll(data);
  await keepRecoveryCode(normalizeCode(code));
  await giveConsent(new Date());
}
