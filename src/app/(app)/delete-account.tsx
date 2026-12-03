import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { useAuth } from '@/lib/auth/session';
import { confirm } from '@/lib/confirm';

const GOES = [
  'Your sign-in: password, email, and the Google, Apple or Telegram account linked to it',
  'Your practice results and saved questions',
  'Your vocabulary progress, decks and game scores',
  'Your goals, roadmap, XP and achievements',
];

// Deleting an account the person made themselves (a registered one; the
// school's own students and teachers never see this screen). It says what
// goes, asks once more, and then the account is gone: the session ends with
// it, and the route guards in the root layout fall back to Welcome.
export default function DeleteAccountScreen() {
  const colors = useColors();
  const me = useMe().data;
  const { deleteAccount } = useAuth();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setProblem(null);
    try {
      await deleteAccount();
      haptics.success();
    } catch (e) {
      haptics.error();
      setProblem(describeError(e));
      setBusy(false);
    }
  }

  function ask() {
    confirm({
      title: 'Delete your account?',
      message: 'Everything in it is removed for good. This can’t be undone.',
      confirm: 'Delete',
      destructive: true,
      onConfirm: () => void run(),
    });
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ gap: 20, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40 }}>
      <View style={{ gap: 8 }}>
        <Text variant="title2" accessibilityRole="header" style={{ color: colors.title }}>
          This removes your account for good
        </Text>
        <Text variant="body" style={{ color: colors.ink2 }}>
          {me?.email ? `The account of ${me.email} and everything in it will be deleted:` : 'Your account and everything in it will be deleted:'}
        </Text>
      </View>
      <View style={{ gap: 12 }}>
        {GOES.map((line) => (
          <View key={line} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ paddingTop: 2 }}>
              <Icon as={Trash2} size={18} color={colors.bad} />
            </View>
            <Text variant="callout" style={{ color: colors.ink, flex: 1 }}>
              {line}
            </Text>
          </View>
        ))}
      </View>
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        There is no way to get it back. You can make a new account later with the same email or number.
      </Text>
      {problem && <Notice tone="error" message={problem} />}
      <Button label="Delete my account" variant="destructive" icon={Trash2} onPress={ask} loading={busy} />
    </ScrollView>
  );
}
