import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookOpenCheck, Calculator, ChevronLeft, Clock, Lightbulb, ListOrdered, Pause, Play, ShieldCheck, Target } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Expect, Fact } from '@/components/assessment/before';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { art } from '@/design/assets';
import { useColors } from '@/design/colors';
import { useSession } from '@/lib/session-context';
import { useFirstRun } from '@/lib/start/store';
import { loadProgress } from '@/lib/storage';
import type { PlacementSubject } from '@/lib/types';

const SUBJECT_LABEL: Record<PlacementSubject, string> = {
  math: 'Math',
  english: 'English',
};

// The page before the Level Check, laid out like the page before a mock test:
// what it is (the subject's picture, the kind, the name), its facts as rows,
// what to expect, and Begin fixed at the bottom. A test already begun is
// taken up where it stopped instead.
export default function InstructionsScreen() {
  const { subject } = useLocalSearchParams<{ subject: PlacementSubject }>();
  const { beginTest, restoreTest } = useSession();
  const [checking, setChecking] = useState(true);
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const firstRun = useFirstRun();

  useEffect(() => {
    let cancelled = false;
    loadProgress(subject).then((progress) => {
      if (cancelled) return;
      if (progress) {
        restoreTest(progress);
        router.replace({ pathname: '/placement/[subject]/test', params: { subject } });
      } else {
        setChecking(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [subject, restoreTest]);

  if (checking) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  }

  const math = subject === 'math';
  const hue = math ? 'math' : 'english';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={{ height: 52, justifyContent: 'center', paddingHorizontal: 6 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
          <Icon as={ChevronLeft} size={24} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 14 }}>
        {/* What it is: the subject's picture, the kind as a chip, its name. */}
        <View style={{ alignItems: 'center', gap: 8, paddingBottom: 6 }} accessible accessibilityRole="header" accessibilityLabel={`${SUBJECT_LABEL[subject]} Level Check. Before you begin`}>
          <Image source={art[math ? 'levelcheckMath' : 'levelcheckEnglish']} style={{ width: 128, height: 128 }} contentFit="contain" aria-hidden />
          <View>
            <Chip label="Level Check" tone={hue} />
          </View>
          <Text variant="largeTitle" style={{ color: colors.ink }}>
            {SUBJECT_LABEL[subject]}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center', maxWidth: 300 }}>
            It finds the class that fits you now. You take it once: answer to the best of your ability.
          </Text>
        </View>

        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14 }}>
          <Fact icon={ListOrdered} label="Questions" value="50" />
          <Fact icon={Clock} label="Time" value="60 minutes" />
          {math && <Fact icon={Calculator} label="Calculator" value="Built in" />}
          <Fact icon={Target} label="Attempts" value="One" last />
        </View>

        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon as={Lightbulb} size={18} color={colors.accent} />
            <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
              What to expect
            </Text>
          </View>
          <Expect icon={Bookmark}>Mark questions to come back to, and cross out choices you rule out.</Expect>
          <Expect icon={Pause}>Leave, and the clock pauses: you continue where you stopped.</Expect>
          <Expect icon={BookOpenCheck}>Afterwards you see your level, and every question with its explanation.</Expect>
          <Expect icon={ShieldCheck}>{firstRun ? 'Your level goes into your plan. Your answers never leave this phone.' : 'Nothing is saved or sent anywhere: it all stays on this phone.'}</Expect>
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
        <Button
          label="Begin · 60 minutes"
          icon={Play}
          onPress={() => {
            beginTest();
            router.replace({ pathname: '/placement/[subject]/test', params: { subject } });
          }}
        />
      </View>
    </View>
  );
}
