import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { CATEGORIES, CHANNELS, GENERAL } from './categories';
import { canPush, notifications } from './native';

// Whether the person lets the app notify them, and asking for it.
//
// Asking is never done at launch or signed out: a card on Home (and at the
// top of the notifications sheet) offers it once someone is signed in, a
// parent is asked after adding a child. "Not now" hides the card for two
// weeks, then once more, then the choice is only in Settings.

export type PushPermission =
  | 'unavailable' // this build can't receive pushes (Expo Go, an older build, the web)
  | 'undetermined' // never asked: the system's question can still be shown
  | 'granted'
  | 'denied'; // refused: only the phone's own settings can change it

let state: PushPermission = canPush() ? 'undetermined' : 'unavailable';
let read = false;
const listeners = new Set<() => void>();

function set(next: PushPermission) {
  read = true;
  if (next === state) return;
  state = next;
  listeners.forEach((tell) => tell());
}

/** Android's channels: made before the system's question (Android 13 shows it only once a channel exists), and kept current. */
export async function ensureChannels(names?: Record<string, string>): Promise<void> {
  const N = notifications();
  if (!N || Platform.OS !== 'android') return;
  await N.setNotificationChannelAsync(GENERAL, { name: 'General', importance: N.AndroidImportance.DEFAULT });
  await Promise.all(
    CHANNELS.filter((id) => id !== GENERAL).map((id) => {
      const c = CATEGORIES[id]!;
      return N.setNotificationChannelAsync(id, {
        name: names?.[id] ?? c.label,
        description: c.about || undefined,
        importance: c.loud ? N.AndroidImportance.HIGH : N.AndroidImportance.DEFAULT,
      });
    }),
  );
}

/** Reads the phone's answer as it is now (it can change in the phone's settings while the app is away). */
export async function refreshPushPermission(): Promise<PushPermission> {
  const N = notifications();
  if (!N) return state;
  try {
    const p = await N.getPermissionsAsync();
    // iOS: provisional and ephemeral permission deliver too.
    const ok = p.granted || (p.ios?.status != null && p.ios.status >= N.IosAuthorizationStatus.AUTHORIZED);
    set(ok ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied');
  } catch {
    // Leave what was known.
  }
  return state;
}

/** Shows the system's question (once: after a refusal only the phone's settings can change it). */
export async function askForPush(): Promise<PushPermission> {
  const N = notifications();
  if (!N) return state;
  try {
    await ensureChannels();
    await N.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
  } catch {
    // The question could not be shown: what the phone says now stands.
  }
  return refreshPushPermission();
}

if (canPush()) {
  void refreshPushPermission();
  AppState.addEventListener('change', (s) => {
    if (s === 'active') void refreshPushPermission();
  });
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

/** The permission as last read; `known` is false until the first read (so nothing flashes at launch). */
export function usePushPermission(): { permission: PushPermission; known: boolean } {
  const permission = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  const known = useSyncExternalStore(
    subscribe,
    () => read || state === 'unavailable',
    () => true,
  );
  return { permission, known };
}

// --- The offer's memory: this phone's, not an account's ---

const OFFER_KEY = '@makonbook/push/offer';
const AGAIN_AFTER = 14 * 86_400_000;
type Offer = { times: number; at: number };

let offer: Offer = { times: 0, at: 0 };
let offerRead = false;
const offerListeners = new Set<() => void>();

void AsyncStorage.getItem(OFFER_KEY)
  .catch(() => null)
  .then((raw) => {
    try {
      const v = raw ? (JSON.parse(raw) as Offer) : null;
      if (v && typeof v.times === 'number' && typeof v.at === 'number') offer = v;
    } catch {
      // A broken entry: as if never offered.
    }
    offerRead = true;
    offerListeners.forEach((tell) => tell());
  });

/** "Not now": the offer steps back. */
export function putOffPushOffer() {
  offer = { times: offer.times + 1, at: Date.now() };
  offerListeners.forEach((tell) => tell());
  AsyncStorage.setItem(OFFER_KEY, JSON.stringify(offer)).catch(() => {});
}

function offerShows(): boolean {
  if (!offerRead || offer.times >= 2) return false;
  return offer.times === 0 || Date.now() - offer.at >= AGAIN_AFTER;
}

/** Whether to offer notifications now: possible, never answered, and not put off lately. */
export function usePushOffer(): boolean {
  const { permission, known } = usePushPermission();
  const shows = useSyncExternalStore(
    (tell) => {
      offerListeners.add(tell);
      return () => {
        offerListeners.delete(tell);
      };
    },
    offerShows,
    () => false,
  );
  return known && permission === 'undetermined' && shows;
}
