import { Platform } from 'react-native';

// Desmos API key for the graphing calculator, read from the environment at
// build time. Set EXPO_PUBLIC_DESMOS_API_KEY in a git-ignored `.env` file for
// local development (see `.env.example`) and as an EAS environment variable
// for builds. Request a key at https://www.desmos.com/api.
//
// EXPO_PUBLIC_ values are inlined into the app bundle, so this is not a secret
// from anyone who has the app, but it must never be committed to the repo.
export const DESMOS_API_KEY = process.env.EXPO_PUBLIC_DESMOS_API_KEY ?? '';

/** The scheme of links into this app (app.json's `scheme`). */
export const APP_SCHEME = 'makonbookmobile';

/** The privacy policy's page, unless the server names another (`privacy_url` in the app config). Its text is store/privacy-policy.html. */
export const PRIVACY_URL = 'https://sites.google.com/view/makonbook-privacy-policy/';

// Where "Update" sends people when this build is too old. The App Store's id
// is the one builds are submitted to (eas.json, `ascAppId`).
const APP_STORE_ID = '6825079533';
const ANDROID_PACKAGE = 'com.nazacd.makonbookmobile';

export const STORE_URL: string | null =
  Platform.OS === 'android'
    ? `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`
    : Platform.OS === 'ios'
      ? `https://apps.apple.com/app/id${APP_STORE_ID}`
      : null;
