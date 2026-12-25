import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { Picked } from './file';

// A PDF another app hands to this one ("Open with", "Share", iPhone's "Open
// in"): kept here from the moment the system starts the app with it
// (app/+native-intent) until someone who may use it is signed in
// (components/sets/PdfGate). Only its address is kept: it is copied into the
// app's own folder there.
//
// - Tapped or "Open with": the file's address is the app's link itself.
//   Android gives content://…, an iPhone file://… (a copy of its own).
// - "Share" on Android has no address in the link: expo-sharing keeps the
//   intent and starts the app with <scheme>://expo-sharing. That package is
//   in the Android app only (package.json): an iPhone doesn't need it, "Open
//   in" is the system's own. Its getResolvedSharedPayloadsAsync is not used:
//   it writes the file under the name the other app chose.

export type Opened = Picked & { /** Shared with it and not taken: one at a time. */ more: number; /** It started the app. */ initial: boolean };

let waiting: Opened | null = null;
const listeners = new Set<() => void>();

export const openedPdf = () => waiting;
export function subscribeOpened(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const put = (o: Opened | null) => {
  waiting = o;
  listeners.forEach((l) => l());
};
export const clearOpened = () => put(null);

/** Only what the system hands over: never an address of our own from somebody's link. */
const isFile = (url: string) => (Platform.OS === 'android' ? url.startsWith('content://') : Platform.OS === 'ios' && url.startsWith('file://'));

function shared(initial: boolean): Opened | null {
  if (Platform.OS !== 'android' || requireOptionalNativeModule('ExpoSharing') == null) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  const uris = Sharing.getSharedPayloads()
    .filter((p) => p.mimeType === 'application/pdf' && isFile(p.value))
    .map((p) => p.value);
  Sharing.clearSharedPayloads();
  return uris[0] ? { uri: uris[0], name: '', more: uris.length - 1, initial } : null;
}

/** True when the link was a file handed to the app: there is no page to open for it. */
export function takeLink(url: string, initial: boolean): boolean {
  try {
    if (isFile(url)) {
      put({ uri: url, name: '', more: 0, initial });
      return true;
    }
    if (/^[\w.+-]+:\/\/expo-sharing\/?$/.test(url)) {
      const file = shared(initial);
      if (file) put(file);
      return true;
    }
  } catch {
    // A file we can't take: the app just opens.
    return true;
  }
  return false;
}
