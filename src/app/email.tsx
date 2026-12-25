import { useRef, useState } from 'react';
import { ScrollView, View, type TextInput } from 'react-native';

import { CodeSteps } from '@/components/auth/CodeSteps';
import { Button } from '@/components/Button';
import { AiPermissionSheet } from '@/components/consent/AiPermission';
import { Notice } from '@/components/Notice';
import { PrivacyLink } from '@/components/PrivacyLink';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { checkEmailCode, sendEmailCode, signUp, useAppConfig } from '@/lib/api/accounts';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/session';

const MIN_LENGTH = 8;

// An email address and the code sent to it. An account with that address is
// signed in; a new address goes on to a name and a password, and becomes a
// free account. One screen for both, because the person doesn't know which
// they are until the code is checked.
export default function EmailScreen() {
  const colors = useColors();
  const { adopt } = useAuth();
  // Set once the code is right and the address is new: the ticket for creating the account.
  const [ticket, setTicket] = useState<string | null>(null);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}>
      {ticket ? (
        <NewAccount ticket={ticket} onExpired={() => setTicket(null)} />
      ) : (
        <>
          <Text variant="body" style={{ color: colors.ink2 }}>
            We’ll email you a code. If you already have an account you’ll be signed in; if not, you can make one.
          </Text>
          <CodeSteps
            to="email"
            send={sendEmailCode}
            verify={async (email, code) => {
              const answer = await checkEmailCode(email, code);
              if (answer.status === 'signed_in') await adopt(answer.login);
              else setTicket(answer.email_ticket);
            }}
          />
        </>
      )}
      <PrivacyLink />
    </ScrollView>
  );
}

function NewAccount({ ticket, onExpired }: { ticket: string; onExpired: () => void }) {
  const colors = useColors();
  const { adopt } = useAuth();
  const lastRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Validated as people type, not after they press the button.
  const longEnough = password.length >= MIN_LENGTH;
  const canSubmit = first.trim() !== '' && last.trim() !== '' && longEnough && !busy;

  // The name is checked by an AI, unless they say no: asked before it goes anywhere (a server that takes the answer names the privacy page).
  const asks = !!(useAppConfig().data as { privacy_url?: string } | undefined)?.privacy_url;
  const [answer, setAnswer] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);

  function submit() {
    if (!canSubmit) return;
    if (asks && answer === null) setAsking(true);
    else void create(answer ?? undefined);
  }

  async function create(ai?: boolean) {
    setBusy(true);
    setProblem(null);
    setPasswordError(null);
    try {
      await adopt(await signUp({ email_ticket: ticket, first_name: first.trim(), last_name: last.trim(), password, ai_permission: ai }));
      haptics.success();
      // The route guard in the root layout moves to the app on its own.
    } catch (e) {
      haptics.error();
      if (e instanceof ApiError && e.code === 'weak_password') setPasswordError(describeError(e));
      else if (e instanceof ApiError && e.code === 'invalid_ticket') onExpired();
      else setProblem(describeError(e));
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <Text variant="body" style={{ color: colors.ink2 }}>
        That email is new here. Tell us your name and choose a password to make your account.
      </Text>
      <TextField
        label="First name"
        value={first}
        onChangeText={setFirst}
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="next"
        onSubmitEditing={() => lastRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={lastRef}
        label="Surname"
        value={last}
        onChangeText={setLast}
        autoCapitalize="words"
        autoComplete="family-name"
        textContentType="familyName"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={passwordRef}
        label="Password"
        secure
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setPasswordError(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
        error={passwordError ?? (password !== '' && !longEnough ? `At least ${MIN_LENGTH} characters.` : null)}
        hint={`At least ${MIN_LENGTH} characters.`}
      />
      {problem && <Notice tone="error" message={problem} />}
      <Button label="Create account" onPress={submit} loading={busy} disabled={!canSubmit && !busy} />
      {asking && (
        <AiPermissionSheet
          onClose={() => setAsking(false)}
          onAnswer={() => {}}
          answer={(allowed) => {
            setAnswer(allowed);
            setAsking(false);
            void create(allowed);
          }}
        />
      )}
    </View>
  );
}
