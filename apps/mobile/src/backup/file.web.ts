/**
 * In the browser the backup downloads as a file and is opened from disk.
 * Nothing is sent anywhere.
 */
import * as DocumentPicker from 'expo-document-picker';

export async function saveBackupFile(name: string, contents: string, _title: string): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset?.file) return null;
  return asset.file.text();
}
