import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { Button } from '@/components/Button';
import { useAiGate } from '@/components/consent/AiPermission';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { namesWaiting } from '@/lib/api/consent';
import { describeError } from '@/lib/api/errors';
import { useMe, useSetUsername } from '@/lib/api/queries';
import { notify } from '@/lib/confirm';

// Same rules as the API (normalizeUsername in makonbook-api): starts with a
// letter so it can't be mistaken for a phone number, and doesn't end in a dot.
const PATTERN = /^[a-z][a-z0-9_.]{1,28}[a-z0-9_]$/;

function problemWith(value: string): string | null {
  if (value === '') return null;
  if (!/^[a-z]/.test(value)) return 'Start with a letter.';
  if (/[^a-z0-9_.]/.test(value)) return 'Use only letters, numbers, dots and underscores.';
  if (value.length < 3) return 'At least 3 characters.';
  if (value.length > 30) return 'At most 30 characters.';
  if (value.endsWith('.')) return "Can't end with a dot.";
  return null;
}

export default function UsernameScreen() {
  const currentUsername = useMe().data?.username ?? '';
  const waitingFor = namesWaiting(useMe().data).username;
  const save = useSetUsername();
  const gate = useAiGate();
  const [value, setValue] = useState(currentUsername);
  const [serverError, setServerError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const normalized = value.trim().toLowerCase();
  const inlineError = problemWith(normalized);
  const canSave = PATTERN.test(normalized) && normalized !== currentUsername && !save.isPending;

  function submit() {
    if (!canSave) return;
    setServerError(null);
    setProblem(null);
    gate.before(() => write());
  }

  function write() {
    save.mutate(normalized, {
      onSuccess: ({ waiting }) => {
        haptics.success();
        router.back();
        if (waiting) notify({ title: 'Almost there', message: 'Our team will look at your new username first. Until then the old one stays.' });
      },
      onError: (e) => {
        haptics.error();
        if (e instanceof ApiError && e.code === 'username_taken') {
          setServerError('Someone already has this username. Try another.');
        } else if (e instanceof ApiError && e.code === 'invalid_username') {
          setServerError(e.message);
        } else if (e instanceof ApiError && e.code === 'name_not_allowed') {
          // The server's check refused it (the API's spec 33): said at the field, like any other reason to choose another.
          setServerError(describeError(e));
        } else {
          setProblem(describeError(e));
        }
      },
    });
  }

  return (
    <ScrollView
      className="flex-1 bg-brand"
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-6 px-5 pb-10 pt-6">
      <TextField
        label="Username"
        value={value}
        onChangeText={(v) => {
          setValue(v);
          setServerError(null);
        }}
        prefix="@"
        placeholder="sat.student"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
        maxLength={30}
        returnKeyType="done"
        onSubmitEditing={submit}
        error={serverError ?? inlineError}
        hint="3–30 characters: letters, numbers, dots and underscores."
        autoFocus
      />

      {waitingFor && <Notice tone="info" message={`@${waitingFor} waits for our team to look at it.`} />}
      {problem && <Notice tone="error" message={problem} />}

      <Button label="Save" onPress={submit} loading={save.isPending} disabled={!canSave && !save.isPending} />
      {gate.sheet}
    </ScrollView>
  );
}
