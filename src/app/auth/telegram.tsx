import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { telegramTicket } from '@/lib/api/accounts';
import { describeError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/session';

// Where Telegram's sign-in comes back into the app:
// makonbookmobile://auth/telegram?ticket=… (or ?error=… when it didn't
// work). The ticket is exchanged for a session; the route guard in the root
// layout then opens the app on its own, since this screen is for signed-out
// people only.
export default function TelegramReturn() {
  const colors = useColors();
  const { adopt } = useAuth();
  const { ticket, error } = useLocalSearchParams<{ ticket?: string; error?: string }>();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!ticket) return;
    let left = false;
    telegramTicket(ticket)
      .then((login) => adopt(login))
      .catch((e) => {
        if (!left) setProblem(describeError(e));
      });
    return () => {
      left = true;
    };
    // Once per ticket: adopt is a new function on every render of the provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket]);

  const failed = problem ?? (error || !ticket ? 'Telegram sign-in didn’t work this time. Try again, or use another way.' : null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      {failed ? (
        <>
          <View style={{ alignSelf: 'stretch' }}>
            <Notice tone="error" title="Couldn’t sign you in" message={failed} />
          </View>
          <Button label="Back to sign in" variant="tonal" onPress={() => router.replace('/sign-in')} style={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.accent} />
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Signing you in with Telegram…
          </Text>
        </>
      )}
    </View>
  );
}
