/**
 * Saving and picking the backup file on the phone. The file goes through the
 * share sheet, so the person chooses where it lives: Files, a drive, a laptop.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function saveBackupFile(name: string, contents: string, title: string): Promise<boolean> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(contents);
  try {
    await Sharing.shareAsync(file.uri, { dialogTitle: title, mimeType: 'application/octet-stream', UTI: 'public.data' });
    return true;
  } finally {
    // The share sheet has its own copy; nothing stays in the app's cache.
    if (file.exists) file.delete();
  }
}

/** The text of a picked file, or null when the person cancels. */
export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  try {
    return await file.text();
  } finally {
    if (file.exists) file.delete();
  }
}
