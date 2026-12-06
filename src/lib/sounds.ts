import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { useSyncExternalStore } from 'react';

// Small sounds (the achievement chime), on unless the person turns them off
// in Me. The three chimes are the web's, note for note, written out as files
// by scripts/make-chimes.mjs and played with expo-audio. The package's code is
// loaded only when the build has its native half: a development build made
// before the package was added has none, and there nothing plays and Me shows
// no switch (`canPlaySounds`).
//
// A chime is polite: it is silent when the phone is (the iPhone's switch, an
// Android phone on silent or vibrate), and it plays over the person's music
// without pausing or lowering it. Both come from the audio mode, which must be
// set before the first play: until then iOS would stop other apps' sound and
// Android would take the audio focus from them.

const available = process.env.EXPO_OS !== 'web' && requireOptionalNativeModule('ExpoAudio') != null;

export const canPlaySounds = () => available;

export type Chime = 'achievement' | 'challenge' | 'quest';

const FILES: Record<Chime, number> = {
  achievement: require('../../assets/sounds/chime-achievement.wav'),
  challenge: require('../../assets/sounds/chime-challenge.wav'),
  quest: require('../../assets/sounds/chime-quest.wav'),
};

// The choice is this phone's, not an account's: signing out keeps it.
const KEY = '@makonbook/sounds';

let on = true;
/** Set once the person has chosen in this run: a slow read must not undo it. */
let chosen = false;
const listeners = new Set<() => void>();

const read = AsyncStorage.getItem(KEY)
  .catch(() => null)
  .then((saved) => {
    if (chosen || saved !== 'off') return;
    on = false;
    listeners.forEach((tell) => tell());
  });

function setSoundsOn(next: boolean) {
  chosen = true;
  on = next;
  listeners.forEach((tell) => tell());
  (next ? AsyncStorage.removeItem(KEY) : AsyncStorage.setItem(KEY, 'off')).catch(() => {});
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

/** Whether sounds are on, and the way to change it. Every user of it follows a change at once. */
export function useSounds(): [boolean, (on: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => on, () => true), setSoundsOn];
}

/** A chime that could still be playing is let go after this long whatever happened. */
const LONGEST = 3000;

let mode: Promise<void> | null = null;

async function play(kind: Chime) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Audio = require('expo-audio') as typeof import('expo-audio');
  mode ??= Audio.setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false, allowsRecording: false, shouldRouteThroughEarpiece: false }).catch((error: unknown) => {
    // Without the mode a chime would cut into other apps' sound: none plays, and the next one asks again.
    mode = null;
    throw error;
  });
  await mode;
  // A player for each chime, let go when it ends: one kept for later would hold
  // the phone's sound output (and, on Android, a media session) between chimes
  // that are hours apart.
  const player = Audio.createAudioPlayer(FILES[kind]);
  let gone = false;
  const letGo = () => {
    if (gone) return;
    gone = true;
    clearTimeout(timer);
    finished.remove();
    try {
      player.remove();
      player.release();
    } catch {
      // Already released with the app's reload.
    }
  };
  const finished = player.addListener('playbackStatusUpdate', (status) => {
    if (status.didJustFinish) letGo();
  });
  const timer = setTimeout(letGo, LONGEST);
  try {
    player.play();
  } catch (error) {
    letGo();
    throw error;
  }
}

/** A short rising chime, two notes (three for a challenge), like a level-up bell. Never throws. */
export function chime(kind: Chime = 'achievement') {
  if (!available) return;
  read
    .then(() => (on ? play(kind) : undefined))
    .catch(() => {
      // No sound here: the toast is enough.
    });
}
