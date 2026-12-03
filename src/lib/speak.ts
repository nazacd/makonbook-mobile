import { requireOptionalNativeModule } from 'expo';

// Saying a word aloud with the phone's own voice (expo-speech: no files, no
// network). The package's code is loaded only when the build has its native
// half: a development build made before the package was added has none, and
// there the buttons simply aren't shown (`canSpeak`).

const available = process.env.EXPO_OS !== 'web' && requireOptionalNativeModule('ExpoSpeech') != null;

export const canSpeak = () => available;

export function speak(text: string) {
  if (!available) return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Speech = require('expo-speech') as typeof import('expo-speech');
  // A second press starts over instead of queueing.
  Speech.stop()
    .catch(() => {})
    .then(() => Speech.speak(text, { language: 'en-US', rate: 0.9 }));
}
