import { requireOptionalNativeModule } from 'expo';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { APP_SCHEME } from './config';

// Pages of other sites that belong to something done here, opened inside the
// app: Google's and Telegram's sign-in in the system's own sign-in sheet
// (Apple refuses apps that send people away to the browser for it), and the
// privacy policy in the system's reader. The package is loaded only in a
// build that has its native half; without it, or when the phone has no
// browser that can do it, the page opens in the browser as it used to.

const available = process.env.EXPO_OS !== 'web' && requireOptionalNativeModule('ExpoWebBrowser') != null;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const browser = () => require('expo-web-browser') as typeof import('expo-web-browser');

/** What a sign-in page came back with: `ticket` to trade for a session, or `error`. */
export type SignInReturn = { ticket?: string; error?: string };

/**
 * Opens a sign-in page and waits until it closes. It ends in a link into this
 * app (makonbookmobile://auth/google?ticket=…). On an iPhone the sheet keeps
 * that link to itself: what it carried is the answer here. On Android the
 * system opens the link, so its screen gets it and there is nothing to
 * answer: null, as when the person closed the page.
 */
export async function openSignIn(url: string): Promise<SignInReturn | null> {
  if (!available) return fallback(url);
  let result;
  try {
    result = await browser().openAuthSessionAsync(url, `${APP_SCHEME}://auth`);
  } catch {
    return fallback(url);
  }
  return Platform.OS === 'ios' && result.type === 'success' ? readReturn(result.url) : null;
}

async function fallback(url: string): Promise<null> {
  await Linking.openURL(url);
  return null;
}

/** The ticket or the error in a link back into the app. A link with neither is an error: the screen must say something. */
export function readReturn(link: string): SignInReturn {
  const q = Linking.parse(link).queryParams ?? {};
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const ticket = one(q.ticket);
  return ticket ? { ticket } : { error: one(q.error) ?? 'failed' };
}

/** Opens a page to read (the privacy policy), over the app. */
export async function openPage(url: string): Promise<void> {
  if (available) {
    try {
      await browser().openBrowserAsync(url);
      return;
    } catch {
      // No browser that can: the phone's own, below.
    }
  }
  await Linking.openURL(url).catch(() => {});
}
