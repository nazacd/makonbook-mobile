import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Mako } from '@/components/mascot/Mako';
import { Notice } from '@/components/Notice';
import { DraftSummary, QuestionStep } from '@/components/onboarding/Questions';
import { Text } from '@/components/Text';
import { art } from '@/design/assets';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { fetchFoundationMap } from '@/lib/api/foundation';
import { useSaveOnboarding } from '@/lib/api/roadmaps';
import { useSeason } from '@/lib/season';
import { answered, clamp, EMPTY_DRAFT, QUESTIONS, toAnswers, type Draft } from '@/lib/start/draft';
import { placementOf, type Levels } from '@/lib/start/levels';
import { useStart } from '@/lib/start/store';

// Onboarding (free accounts; the API's specs 22.3 and 24): a few questions
// about the student's SAT, from which their roadmap is built: each chosen
// subject at a level from its current score (below 450 Foundation, 450–590
// Pre-SAT, 600+ Advanced). A new phone asks them before the account
// (`app/start`); this is the same questions for an account that hasn't
// answered yet, offered on Learn, starting from whatever the phone already
// holds. The web asks over a globe; here it is one question a screen.

const STEPS = ['welcome', ...QUESTIONS, 'finale'] as const;
type Step = (typeof STEPS)[number];

export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { season } = useSeason();
  const save = useSaveOnboarding();
  const start = useStart();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  // What was answered before the account, if this phone has it.
  const [draft, setDraft] = useState<Draft>(() => (start.state.who === 'new' ? start.state.draft : EMPTY_DRAFT));
  const answer = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  // And what the Level Check said there, if it was taken in that first run (the hand-off didn't go through).
  const levels: Levels = start.state.who === 'new' ? start.state.levels : {};

  const name: Step = STEPS[step]!;
  const go = (to: number) => setStep(clamp(to, 0, STEPS.length - 1));
  const next = () => go(step + 1);
  const { dream } = draft;

  function build() {
    const answers = toAnswers(draft, placementOf(levels));
    if (!answers) return;
    save.mutate(answers, {
      onSuccess: async (r) => {
        haptics.success();
        start.clear();
        // Foundation Math chosen means the new course (spec 41.5), which isn't in the roadmaps' list.
        const foundation = await fetchFoundationMap(queryClient).then(
          (m) => m.yours,
          () => false,
        );
        // The map of the one course built, over Learn; with two, Learn lists them.
        router.back();
        if (foundation && r.roadmaps.length === 0) router.push('/foundation');
        else if (!foundation && r.roadmaps.length === 1) router.push({ pathname: '/roadmap/[id]', params: { id: r.roadmaps[0]!.id } });
      },
      onError: () => haptics.error(),
    });
  }

  if (save.isPending || save.isSuccess) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text variant="title" accessibilityRole="header" style={{ color: colors.title, marginTop: 8 }}>
          Building your road
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center' }}>
          {dream ? `To ${dream.name}, lesson by lesson.` : 'Lesson by lesson.'}
        </Text>
      </View>
    );
  }

  const footer = name !== 'welcome' && (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
      <Button label="Back" variant="plain" icon={ArrowLeft} onPress={() => go(step - 1)} />
      <View style={{ flex: 1 }}>
        {name === 'finale' ? (
          <Button label="Build my roadmap" onPress={build} />
        ) : name === 'dream' ? (
          <Button label={dream ? 'This is my dream' : 'I’m not sure yet'} variant={dream ? 'primary' : 'secondary'} onPress={next} />
        ) : (
          <Button label="Continue" onPress={next} disabled={!answered(draft, name)} />
        )}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close: nothing is saved until the end">
          <Text variant="callout" weight="semiBold" style={{ color: colors.accent }}>
            Close
          </Text>
        </Pressable>
        {/* How far along: a dash per question. */}
        {name !== 'welcome' && name !== 'finale' && (
          <View accessible accessibilityRole="progressbar" accessibilityLabel={`Question ${step} of ${QUESTIONS.length}`} style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
            {QUESTIONS.map((q, i) => (
              <View key={q} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? colors.primary : colors.track }} />
            ))}
          </View>
        )}
      </View>

      {name === 'welcome' || name === 'finale' ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 16 }}>
          {name === 'welcome' ? (
            <View style={{ gap: 16 }}>
              <Image source={art.onboardingWorld} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 20 }} contentFit="cover" aria-hidden />
              <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title }}>
                Where is your road going?
              </Text>
              <Text variant="body" style={{ color: colors.ink2 }}>
                Choose your dream university, answer a few questions about your SAT, and we’ll draw your road there, lesson by lesson. About two minutes.
              </Text>
              <Button label="Start" onPress={next} />
            </View>
          ) : (
            <>
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Mako emotion="celebrate" size={104} season={season} />
                <Text variant="title" accessibilityRole="header" style={{ color: colors.title, textAlign: 'center' }}>
                  {dream ? 'Your road is drawn' : 'Your plan is ready'}
                </Text>
                {dream && (
                  <Text variant="callout" style={{ color: colors.ink2, textAlign: 'center' }}>
                    From Tashkent to {dream.name}
                  </Text>
                )}
              </View>
              <DraftSummary draft={draft} placed={levels} />
              {save.isError && <Notice tone="error" message={describeError(save.error)} />}
            </>
          )}
        </ScrollView>
      ) : (
        <QuestionStep name={name} draft={draft} answer={answer} next={next} />
      )}
      {footer}
    </View>
  );
}
