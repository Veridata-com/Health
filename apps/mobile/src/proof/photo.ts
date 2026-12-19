/**
 * Picking a proof photo on the phone. The photo is copied into the app's own
 * documents folder, so it stays when the camera roll changes, and it never
 * leaves the phone.
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

export type PhotoSource = 'camera' | 'library';

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 };

/** The saved photo's address, or null when the person cancels or says no. */
export async function pickProofPhoto(taskId: string, source: PhotoSource): Promise<string | null> {
  const permission = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(OPTIONS) : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const dir = new Directory(Paths.document, 'proof');
  if (!dir.exists) dir.create();
  const dest = new File(dir, `${taskId}-${Date.now()}.jpg`);
  new File(asset.uri).copy(dest);
  return dest.uri;
}
