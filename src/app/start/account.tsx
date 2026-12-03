import { router } from 'expo-router';
import { ArrowLeft, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Providers } from '@/components/auth/Providers';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { MakoSays } from '@/components/onboarding/MakoSays';
import { DraftSummary } from '@/components/onboarding/Questions';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useAppConfig } from '@/lib/api/accounts';
import { resultOf } from '@/lib/start/check';
import { complete } from '@/lib/start/draft';
import { useStart } from '@/lib/start/store';

// The end of the first run: the account that keeps what was just answered.
// Every way to make one that the server offers; someone who has one signs in;
// and it can wait ("Not now" ends the first run and leaves Welcome).
export default function StartAccount() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const config = useAppConfig().data;
  const { state, patch } = useStart();
  const [problem, setProblem] = useState<string | null>(null);
  const ready = state.who === 'new' && complete(state.draft);
  const placed = state.check?.done ? resultOf(state.check).subjects : null;
  const canCreate = !!config?.signup && !!config.email;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', paddingHorizontal: 8 }}>
        <Button label="Back" variant="plain" icon={ArrowLeft} onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24, gap: 16, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title }}>
          {ready ? 'Your road is drawn' : 'Make it yours'}
        </Text>
        <MakoSays emotion={ready ? 'celebrate' : 'happy'} line={ready ? 'An account keeps it, and I’ll have it ready the moment you’re in.' : 'An account keeps your progress on every phone you use.'} />
        {ready && <DraftSummary draft={state.draft} placed={placed ? { math: placed.math.level, english: placed.english.level } : undefined} />}
        {problem && <Notice tone="error" message={problem} />}
        <View style={{ gap: 10 }}>
          <Providers onProblem={setProblem} />
          {canCreate && <Button label="Continue with email" variant="secondary" icon={Mail} onPress={() => router.push('/email')} />}
          <Button label="I already have an account" variant={canCreate ? 'plain' : 'primary'} onPress={() => router.push('/sign-in')} />
          <Button label="Not now" variant="plain" onPress={() => patch({ seen: true })} accessibilityHint="Your answers stay on this phone" />
        </View>
        <Text variant="footnote" style={{ color: colors.ink3, textAlign: 'center' }}>
          Your answers stay on this phone until you have an account.
        </Text>
      </ScrollView>
    </View>
  );
}
