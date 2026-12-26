import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View, type TextInput } from 'react-native';

import { Providers, useProviders } from '@/components/auth/Providers';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PrivacyLink } from '@/components/PrivacyLink';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useAppConfig } from '@/lib/api/accounts';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/session';
import { useParent } from '@/lib/parent/session';

// Every way into an account. Which ones show comes from the server
// (/v1/app/config): Google and Telegram open in the browser and come back
// into the app at /auth/google and /auth/telegram with a ticket; Apple, on
// iPhones, is the system's own sheet; an email code signs in or goes on to a
// new account; a phone number, username or email with a password is always
// there.
export default function SignInScreen() {
  const colors = useColors();
  const { signIn } = useAuth();
  const parent = useParent();
  const config = useAppConfig().data;
  const passwordRef = useRef<TextInput>(null);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrongCredentials, setWrongCredentials] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const canSubmit = login.trim() !== '' && password !== '' && !busy;
  const providers = useProviders();

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setWrongCredentials(false);
    setProblem(null);
    setOffline(false);
    try {
      await signIn(login, password);
      haptics.success();
      // The route guard in the root layout moves to the app on its own.
    } catch (e) {
      haptics.error();
      if (e instanceof ApiError && e.code === 'invalid_credentials') {
        setWrongCredentials(true);
        setPassword('');
        passwordRef.current?.focus();
      } else if (e instanceof ApiError && e.code === 'network') {
        setOffline(true);
      } else {
        setProblem(describeError(e));
      }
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
      {providers.any && (
        <View style={{ gap: 10 }}>
          <Providers onProblem={setProblem} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              or
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
          </View>
        </View>
      )}

      <TextField
        label="Phone number, username or email"
        value={login}
        onChangeText={(text) => {
          setLogin(text);
          setWrongCredentials(false);
        }}
        placeholder="90 123 45 67"
        // The email keyboard: an @ and a dot within reach, and no space added after a dot (usernames have them).
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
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
          setWrongCredentials(false);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        error={wrongCredentials ? 'That sign-in or password isn’t right.' : null}
        hint="First time? Your password is the last 4 digits of your phone number."
      />

      {offline && <Notice tone="warning" message="No internet connection." />}
      {problem && <Notice tone="error" message={problem} />}

      <Button label="Sign in" onPress={submit} loading={busy} disabled={!canSubmit && !busy} />

      <View style={{ alignItems: 'center' }}>
        {config?.email && <Button label="Use an email code instead" variant="plain" onPress={() => router.push('/email')} />}
        {config?.reset ? (
          <Button label="Forgot your password?" variant="plain" onPress={() => router.push('/reset')} />
        ) : (
          <Text variant="footnote" style={{ color: colors.ink3, textAlign: 'center', paddingVertical: 10 }}>
            Forgot your password, or your number changed? Ask the office to reset it.
          </Text>
        )}
        {/* Parents don't sign in: they enter their child's code. (On a parent's
            phone they are already in, and this screen is a student's.) */}
        {parent.kids.length === 0 && (
          <Button label="Ota-onalar uchun" variant="plain" onPress={() => router.replace('/parent-code')} accessibilityHint="Farzandingizning 5 xonali kodi bilan kirish" />
        )}
        {/* Google, Telegram and Apple make a new account here too. */}
        <PrivacyLink />
      </View>
    </ScrollView>
  );
}
