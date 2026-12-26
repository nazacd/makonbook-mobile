import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { AppleSignIn } from '@/components/auth/AppleSignIn';
import { GoogleMark, TelegramMark } from '@/components/brand/ProviderMark';
import { Button } from '@/components/Button';
import * as haptics from '@/design/haptics';
import { appleSignIn, googleStartUrl, telegramStartUrl, useAppConfig, type AppleCredential } from '@/lib/api/accounts';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/session';
import { openSignIn } from '@/lib/browser';

const APPLE_FAILED = 'Apple sign-in didn’t work this time. Try again, or use another way.';

/** Which of the services' own sign-ins the server offers on this phone (/v1/app/config). */
export function useProviders() {
  const config = useAppConfig().data;
  const apple = Platform.OS === 'ios' && !!config?.apple;
  return { apple, google: !!config?.google, telegram: !!config?.telegram, any: apple || !!config?.google || !!config?.telegram };
}

// Apple, Google and Telegram, whichever the server offers. Google and Telegram
// open in the system's sign-in sheet (lib/browser) and end at /auth/google and
// /auth/telegram with a ticket; Apple, on iPhones, is the system's own sheet.
// A new person gets a free account, someone known is signed in.
export function Providers({ onProblem }: { /** What went wrong, for the screen to show; null when a new try starts. */ onProblem: (message: string | null) => void }) {
  const { adopt } = useAuth();
  const config = useAppConfig().data;
  const { apple, google, telegram, any } = useProviders();
  const [leaving, setLeaving] = useState<'google' | 'telegram' | null>(null);

  // Opens the service's own page over the app. It ends in a ticket, which the
  // screens in app/auth trade for a session.
  async function leaveFor(provider: 'google' | 'telegram') {
    onProblem(null);
    setLeaving(provider);
    try {
      const back = await openSignIn(provider === 'google' ? googleStartUrl(config?.web_origin) : await telegramStartUrl('signin'));
      if (back) router.push({ pathname: provider === 'google' ? '/auth/google' : '/auth/telegram', params: back });
    } catch (e) {
      haptics.error();
      onProblem(e instanceof ApiError ? describeError(e) : 'Couldn’t open the sign-in page. Try another way to sign in.');
    } finally {
      setLeaving(null);
    }
  }

  // Apple's sheet gave a credential: the server checks it and answers a session.
  async function withApple(credential: AppleCredential) {
    onProblem(null);
    try {
      await adopt(await appleSignIn(credential));
      haptics.success();
    } catch (e) {
      haptics.error();
      onProblem(e instanceof ApiError && e.code === 'invalid_ticket' ? APPLE_FAILED : describeError(e));
    }
  }

  if (!any) return null;
  return (
    <View style={{ gap: 10 }}>
      {apple && (
        <AppleSignIn
          onCredential={withApple}
          onFailed={() => {
            haptics.error();
            onProblem(APPLE_FAILED);
          }}
        />
      )}
      {google && <Button label="Continue with Google" variant="secondary" leading={<GoogleMark />} loading={leaving === 'google'} onPress={() => leaveFor('google')} />}
      {telegram && <Button label="Continue with Telegram" variant="secondary" leading={<TelegramMark />} loading={leaving === 'telegram'} onPress={() => leaveFor('telegram')} />}
    </View>
  );
}
