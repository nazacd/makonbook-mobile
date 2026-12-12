import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { api, requestAs } from '@/lib/api/client';

import { CHANNELS } from './categories';
import { notifications, projectId } from './native';

// Telling the server which phone this is (the API's spec 39.2). The server
// ties the registration to the session that sends it: logging out ends it
// with no call from here. A phone notifies for what it shows: registering as
// a person takes the phone from a parent's children, and the other way round.

type Device = { token: string; platform: 'ios' | 'android'; lang: 'en' | 'uz' | 'ru'; channels: string[]; app_version: string };

/** This phone's Expo push token, or null when it can't be had now (no permission, no connection, no credentials in this build). */
export async function expoPushToken(): Promise<string | null> {
  const N = notifications();
  const id = projectId();
  if (!N || !id) return null;
  try {
    return (await N.getExpoPushTokenAsync({ projectId: id })).data;
  } catch {
    return null;
  }
}

function device(token: string, lang: Device['lang']): Device {
  return {
    token,
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    lang,
    // Android shows nothing for a channel that doesn't exist: the server sends to these only.
    channels: Platform.OS === 'android' ? CHANNELS : [],
    app_version: Constants.expoConfig?.version ?? '',
  };
}

/** Registers the phone for the signed-in person. An older server has no such endpoint: nothing happens. */
export async function registerPerson(token: string): Promise<boolean> {
  try {
    await api.PUT('/v1/me/push-device', { body: device(token, 'en') });
    return true;
  } catch {
    return false;
  }
}

/** Registers the phone for one child of a parent, in the parent's language. */
export async function registerChild(childToken: string, token: string, lang: 'uz' | 'ru'): Promise<boolean> {
  try {
    await requestAs(childToken, 'PUT', '/v1/parent/push-device', device(token, lang));
    return true;
  } catch {
    return false;
  }
}
