import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CodeSteps } from '@/components/auth/CodeSteps';
import { TelegramMark } from '@/components/brand/ProviderMark';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PrivacyLink } from '@/components/PrivacyLink';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { sendVerifyCode, telegramStartUrl, useAppConfig, verifyPhone, verifyPhoneByTelegram } from '@/lib/api/accounts';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/session';
import { openSignIn } from '@/lib/browser';

// An account made without a phone number (by email, or with Google) sees
// nothing until the number is proven: this is its only screen. By SMS where
// the server sends text messages, or with Telegram, which confirms the number
// in its own app and comes back here (makonbookmobile://phone?ticket=…).
// (or ?error=… when Telegram didn't confirm it).
// A number that already has an account moves the person into that account:
// the answer is that account's session. Someone who would rather not give a
// number can delete the account from here.
export default function PhoneScreen() {
  const colors = useColors();
  const { adopt } = useAuth();
  const config = useAppConfig().data;
  const { ticket, error } = useLocalSearchParams<{ ticket?: string; error?: string }>();
  const [problem, setProblem] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // No SMS on this server: proving a number is Telegram only.
  const sms = config?.reset !== false;

  // Back from Telegram with a ticket.
  useEffect(() => {
    if (!ticket) return;
    let left = false;
    verifyPhoneByTelegram(ticket)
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

  async function openTelegram() {
    setProblem(null);
    setTried(true);
    setLeaving(true);
    try {
      const back = await openSignIn(await telegramStartUrl('verify'));
      if (back) {
        setTried(false);
        router.setParams({ ticket: back.ticket, error: back.error });
      }
    } catch (e) {
      haptics.error();
      setProblem(e instanceof ApiError ? describeError(e) : 'Couldn’t open Telegram. Try again.');
    } finally {
      setLeaving(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}>
      <Text variant="body" style={{ color: colors.ink2 }}>
        Add your phone number to open your account. If you study at SATMAKON, use the number the office has: your classes will appear.
      </Text>
      {problem ? (
        <Notice tone="error" message={problem} />
      ) : (
        // Back from Telegram without a ticket, until they try again.
        error && !ticket && !tried && <Notice tone="error" message="Telegram didn’t confirm your number this time. Try again, or use an SMS code." />
      )}
      {sms ? (
        <CodeSteps to="phone" send={sendVerifyCode} verify={async (phone, code) => adopt(await verifyPhone(phone, code))}>
          {config?.telegram && <Button label="Verify with Telegram" variant="secondary" leading={<TelegramMark />} loading={leaving} onPress={openTelegram} />}
        </CodeSteps>
      ) : config?.telegram ? (
        <Button label="Verify with Telegram" leading={<TelegramMark />} variant="secondary" loading={leaving} onPress={openTelegram} />
      ) : (
        <View>
          <Notice tone="warning" message="Proving a phone number isn’t available right now. Please try again later." />
        </View>
      )}
      <View style={{ alignItems: 'center', paddingTop: 8 }}>
        <Button label="Delete this account" variant="destructive" onPress={() => router.push('/delete-account')} />
        <PrivacyLink />
      </View>
    </ScrollView>
  );
}
