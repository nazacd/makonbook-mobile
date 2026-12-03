import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';

import type { RawBody } from '@/lib/api/client';

// A profile photo from the phone's pictures: the system's own picker and
// square crop, then a 512 × 512 JPEG, which is what the API takes. The two
// packages (expo-image-picker, expo-image-manipulator) are loaded only in a
// build that has their native halves: a development build made before they
// were added has none, and there the photo can't be changed (`canPickPhoto`).

const available = process.env.EXPO_OS !== 'web' && requireOptionalNativeModule('ExponentImagePicker') != null && requireOptionalNativeModule('ExpoImageManipulator') != null;

export const canPickPhoto = () => available;

const SIDE = 512;

/** The chosen picture as the API wants it, or null when the person closed the picker. */
export async function pickPhoto(): Promise<RawBody | null> {
  if (!available) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Picker = require('expo-image-picker') as typeof import('expo-image-picker');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Manipulator = require('expo-image-manipulator') as typeof import('expo-image-manipulator');
  // The system's photo picker needs no permission to be asked.
  const result = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  // The crop screen should have made it square; if it didn't, the middle is taken.
  const side = Math.min(asset.width, asset.height);
  const square = { originX: Math.floor((asset.width - side) / 2), originY: Math.floor((asset.height - side) / 2), width: side, height: side };
  const out = await Manipulator.manipulateAsync(asset.uri, [{ crop: square }, { resize: { width: SIDE, height: SIDE } }], { compress: 0.85, format: Manipulator.SaveFormat.JPEG });
  return { bytes: await new File(out.uri).arrayBuffer(), contentType: 'image/jpeg' };
}
