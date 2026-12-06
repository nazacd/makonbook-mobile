import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CodeSteps } from '@/components/auth/CodeSteps';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { checkResetCode, resetPassword, sendResetCode } from '@/lib/api/accounts';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/session';

const MIN_LENGTH = 8;

// A forgotten password: a code by SMS to the account's number, then a new
// password, which also signs the person in. Only reachable where the server
// sends text messages (/v1/app/config `reset`).
export default function ResetScreen() {
  const colors = useColors();
  const { adopt } = useAuth();
  const [ticket, setTicket] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const longEnough = password.length >= MIN_LENGTH;

  async function save() {
    if (!ticket || !longEnough || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await adopt(await resetPassword(ticket, password));
      haptics.success();
      // The route guard in the root layout moves to the app on its own.
    } catch (e) {
      haptics.error();
      // The ticket ran out while they were choosing: back to the number.
      if (e instanceof ApiError && e.code === 'invalid_ticket') setTicket(null);
      setProblem(describeError(e));
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}>
      {ticket ? (
        <View style={{ gap: 16 }}>
          <Text variant="body" style={{ color: colors.ink2 }}>
            Choose a new password. You’ll be signed in with it straight away.
          </Text>
          <TextField
            label="New password"
            secure
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setProblem(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={save}
            error={problem ?? (password !== '' && !longEnough ? `At least ${MIN_LENGTH} characters.` : null)}
            hint={`At least ${MIN_LENGTH} characters, and not your phone number.`}
          />
          <Button label="Save and sign in" onPress={save} loading={busy} disabled={!longEnough && !busy} />
        </View>
      ) : (
        <>
          <Text variant="body" style={{ color: colors.ink2 }}>
            Enter your account’s phone number. We’ll text you a code to choose a new password.
          </Text>
          {problem && <Notice tone="error" message={problem} />}
          <CodeSteps
            to="phone"
            send={sendResetCode}
            verify={async (phone, code) => {
              setProblem(null);
              setTicket(await checkResetCode(phone, code));
            }}
          />
        </>
      )}
    </ScrollView>
  );
}
