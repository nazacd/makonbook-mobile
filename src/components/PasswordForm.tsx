import { useRef, useState } from 'react';
import { Circle, CircleCheck, LogOut } from 'lucide-react-native';
import { ScrollView, View, type TextInput } from 'react-native';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useChangePassword } from '@/lib/api/queries';

const MIN_LENGTH = 8;

type PasswordFormProps = {
  /** Replacing the temporary password right after the first sign-in. */
  forced: boolean;
  onDone?: () => void;
};

// Used by two screens: (app)/choose-password (forced, the only screen until it
// is done; the route guard then opens the app on its own) and (app)/password
// (from Profile, a sheet that closes when done).
export function PasswordForm({ forced, onDone }: PasswordFormProps) {
  const colors = useColors();
  const change = useChangePassword();
  const newRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [nextError, setNextError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Validated as people type, not after they press the button.
  const longEnough = next.length >= MIN_LENGTH;
  const matches = confirm !== '' && confirm === next;
  // The server rejects the person's own phone number; the app doesn't know it,
  // so anything shaped like a phone number is flagged as it's typed.
  const looksLikePhone = /^\+?\d{9,12}$/.test(next.replace(/[\s()-]/g, ''));
  // Right after signing in with the temporary password it isn't asked again:
  // the API takes an empty one while the account is still on it.
  const needsCurrent = !forced;
  const canSubmit = (!needsCurrent || current !== '') && longEnough && matches && !looksLikePhone && !change.isPending;

  function submit() {
    if (!canSubmit) return;
    setCurrentError(null);
    setNextError(null);
    setProblem(null);
    change.mutate(
      { current_password: needsCurrent ? current : '', new_password: next },
      {
        onSuccess: () => {
          haptics.success();
          onDone?.();
        },
        onError: (e) => {
          haptics.error();
          if (e instanceof ApiError && e.code === 'wrong_password') {
            setCurrentError("That isn't your current password.");
            setCurrent('');
          } else if (e instanceof ApiError && e.code === 'weak_password') {
            setNextError(e.message);
            newRef.current?.focus();
          } else {
            setProblem(describeError(e));
          }
        },
      },
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-brand"
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-5 px-5 pb-10 pt-4">
      {forced && (
        <Text variant="body" style={{ color: colors.ink2 }}>
          You signed in with the temporary password. Choose your own to continue. Only you will
          know it.
        </Text>
      )}

      {needsCurrent && <TextField
        label="Current password"
        error={currentError}
        secure
        value={current}
        onChangeText={(v) => {
          setCurrent(v);
          setCurrentError(null);
        }}
        autoComplete="current-password"
        textContentType="password"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => newRef.current?.focus()}
        autoFocus
      />}

      <View className="gap-3">
        <TextField
          ref={newRef}
          label="New password"
          error={nextError ?? (looksLikePhone ? 'Your phone number can’t be your password.' : null)}
          secure
          value={next}
          onChangeText={(v) => {
            setNext(v);
            setNextError(null);
          }}
          autoComplete="new-password"
          textContentType="newPassword"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmRef.current?.focus()}
          autoFocus={forced}
        />
        <TextField
          ref={confirmRef}
          label="Repeat new password"
          secure
          value={confirm}
          onChangeText={setConfirm}
          autoComplete="new-password"
          textContentType="newPassword"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <View className="gap-1.5 pt-1" accessibilityLiveRegion="polite">
          <Requirement met={longEnough} label={`At least ${MIN_LENGTH} characters`} />
          <Requirement met={matches} label="Both passwords match" />
        </View>
      </View>

      {problem && <Notice tone="error" message={problem} />}

      <Button
        label={forced ? 'Save and continue' : 'Change password'}
        onPress={submit}
        loading={change.isPending}
        disabled={!canSubmit && !change.isPending}
      />

      {!forced && (
        <View className="flex-row items-center justify-center gap-2">
          <Icon as={LogOut} size={15} color={colors.ink3} />
          <Text variant="footnote" style={{ color: colors.ink3 }}>
            Your other devices will be signed out.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function Requirement({ met, label }: { met: boolean; label: string }) {
  const colors = useColors();
  const color = met ? colors.good : colors.ink3;
  return (
    <View
      className="flex-row items-center gap-2"
      accessibilityLabel={`${label}: ${met ? 'done' : 'not yet'}`}>
      <Icon as={met ? CircleCheck : Circle} size={16} color={color} strokeWidth={met ? 2 : 1.75} />
      <Text variant="subhead" style={{ color: met ? colors.ink : colors.ink2 }}>
        {label}
      </Text>
    </View>
  );
}
