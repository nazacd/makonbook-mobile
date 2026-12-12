import { requireOptionalNativeModule } from 'expo';
import Constants, { ExecutionEnvironment } from 'expo-constants';

// Push notifications (the API's spec 39) need expo-notifications' native half
// and the build's own push credentials. Neither is there in Expo Go (it would
// register Expo Go, not this app), nor in a development build made before the
// package was added: there `canPush()` is false, nothing asks for permission,
// nothing registers, and the settings say why. The package's code is loaded
// only behind this check: importing it without its native half throws.

const available =
  process.env.EXPO_OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && requireOptionalNativeModule('ExpoPushTokenManager') != null;

/** This build can receive push notifications (the person may still not have allowed them). */
export const canPush = () => available;

type Notifications = typeof import('expo-notifications');

/** The package, or null where it can't work. */
export function notifications(): Notifications | null {
  if (!available) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as Notifications;
}

/** The Expo project the tokens belong to (app.json's extra.eas.projectId). */
export const projectId = (): string | undefined => (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
