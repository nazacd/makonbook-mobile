import { requireOptionalNativeModule } from 'expo';

// Copying a cup's code. expo-clipboard has native code, and a build made
// before it was added has none (AGENTS gotcha 7): the package is loaded only
// where its native half exists, and the Copy button shows only there
// (`canCopy`). Share, the system's own sheet, always works.
// (components/arena/social/clipboard is the same for a room's code.)

const available = process.env.EXPO_OS !== 'web' && requireOptionalNativeModule('ExpoClipboard') != null;

export const canCopy = () => available;

/** Puts a text on the clipboard; false when it couldn't. */
export async function copyText(text: string): Promise<boolean> {
  if (!available) return false;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Clipboard = require('expo-clipboard') as typeof import('expo-clipboard');
    return await Clipboard.setStringAsync(text);
  } catch {
    return false;
  }
}
