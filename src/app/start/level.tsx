import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Clock, ShieldCheck } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LEVEL_CHECK_SUBJECTS, LevelCheckCard, type LevelCheckStanding } from '@/components/assessment/LevelCheckCard';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import type { Emotion } from '@/components/mascot/Mako';
import { MakoSays } from '@/components/onboarding/MakoSays';
import { Question as Heading } from '@/components/onboarding/Questions';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { LEVEL_LABEL } from '@/lib/api/roadmaps';
import { confirm } from '@/lib/confirm';
import { derive } from '@/lib/start/draft';
import { useStart } from '@/lib/start/store';
import { loadProgress } from '@/lib/storage';
import { TEST_DURATION_MS } from '@/lib/timer';
import type { PlacementSubject } from '@/lib/types';

// After the questions and before the account: the Level Check, offered. A card
// per subject, as on the Level Check's own screen; each says how its test
// stands (not begun, begun and paused, or done with its level and score). One
// subject, both, or neither: the footer skips until a test is done, then goes
// on. A test's level decides that subject's roadmap ahead of the score they
// named (lib/start/levels); without one the score does.

type Begun = Partial<Record<PlacementSubject, { answered: number; minutesLeft: number }>>;

export default function StartLevel() {
  const colors = useColors();
  const { state } = useStart();
  const { levels, draft } = state;
  const [begun, setBegun] = useState<Begun>({});

  // Coming back from a test (or opening the app again): which tests were left half-way.
  useFocusEffect(
    useCallback(() => {
      let left = false;
      Promise.all(LEVEL_CHECK_SUBJECTS.map(({ subject }) => loadProgress(subject).then((p) => [subject, p] as const))).then((all) => {
        if (left) return;
        const next: Begun = {};
        for (const [subject, p] of all) {
          if (p) next[subject] = { answered: Object.values(p.answers).filter((a) => a != null && a !== '').length, minutesLeft: Math.max(1, Math.ceil((TEST_DURATION_MS - p.elapsedMs) / 60_000)) };
        }
        setBegun(next);
      });
      return () => {
        left = true;
      };
    }, [])
  );

  const { currentTotal } = derive(draft);
  const said = draft.current.kind === 'none' ? null : currentTotal;
  // The subject they chose to work on comes first.
  const subjects = draft.focus === 'english' ? [...LEVEL_CHECK_SUBJECTS].reverse() : LEVEL_CHECK_SUBJECTS;
  const done = subjects.filter((s) => levels[s.subject]);
  const paused = subjects.find((s) => begun[s.subject]);

  const mako: { line: string; emotion: Emotion } = paused
    ? { line: 'I kept your place and stopped the clock.', emotion: 'greet' }
    : done.length === 2
      ? { line: 'Both done. I know exactly where to start you.', emotion: 'celebrate' }
      : done.length === 1
        ? { line: `${done[0]!.label}: ${LEVEL_LABEL[levels[done[0]!.subject]!.level]}. ${subjects.find((s) => s !== done[0])!.label} too, or shall we go on?`, emotion: 'happy' }
        : said != null
          ? { line: `You said ${said}. The Level Check tells me for sure.`, emotion: 'thinking' }
          : { line: 'No score yet? This is how I find where your road begins.', emotion: 'happy' };

  const open = (subject: PlacementSubject) => router.push({ pathname: '/placement/[subject]/instructions', params: { subject } });
  const standing = (subject: PlacementSubject): LevelCheckStanding | undefined => {
    const b = begun[subject];
    if (b) return { kind: 'progress', answered: b.answered, total: 50, minutesLeft: b.minutesLeft };
    const l = levels[subject];
    return l ? { kind: 'done', level: LEVEL_LABEL[l.level], score: l.score } : undefined;
  };
  const press = (subject: PlacementSubject, label: string) => {
    // A finished test can be sat again: the new result takes the old one's place.
    if (levels[subject] && !begun[subject]) {
      confirm({ title: `Take ${label} again?`, message: 'It is the whole test again, about an hour. The new result replaces this one.', confirm: 'Take it again', cancel: 'Keep this result', onConfirm: () => open(subject) });
    } else open(subject);
  };
  const outside = (subject: PlacementSubject) => (draft.focus === 'math' && subject === 'english') || (draft.focus === 'english' && subject === 'math');

  return (
    <Frame
      footer={
        <>
          <Button label="Back" variant="plain" icon={ArrowLeft} onPress={() => (router.canGoBack() ? router.back() : router.replace('/start/questions'))} />
          <View style={{ flex: 1 }}>
            {done.length > 0 ? <Button label="Continue" onPress={() => router.push('/start/account')} /> : <Button label="Skip for now" variant="secondary" onPress={() => router.push('/start/account')} accessibilityHint="Your road starts from the score you gave" />}
          </View>
        </>
      }>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 14 }}>
        <Heading title="Find your real level" hint="The Level Check places each road exactly. One subject, both, or none: your call." />
        <MakoSays {...mako} />

        {subjects.map((s) => (
          <View key={s.subject} style={{ gap: 6 }}>
            <LevelCheckCard subject={s} standing={standing(s.subject)} onPress={() => press(s.subject, s.label)} />
            {outside(s.subject) && (
              <Text variant="caption" weight="medium" style={{ color: colors.ink3, paddingHorizontal: 6 }}>
                Not on your road yet: you chose {draft.focus === 'math' ? 'Math' : 'Reading & Writing'}.
              </Text>
            )}
          </View>
        ))}

        <View style={{ gap: 8, paddingTop: 4 }}>
          <Line icon={Clock}>About an hour each. Leave any time: the clock stops and your place is kept.</Line>
          <Line icon={ShieldCheck}>Your level stays on this phone until you make an account. Your answers are never sent.</Line>
        </View>
      </ScrollView>
    </Frame>
  );
}

function Line({ icon, children }: { icon: typeof Clock; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ marginTop: 1 }}>
        <Icon as={icon} size={16} color={colors.ink3} />
      </View>
      <Text variant="footnote" style={{ flex: 1, color: colors.ink2 }}>
        {children}
      </Text>
    </View>
  );
}

function Frame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8 }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' }}>{children}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>{footer}</View>
    </View>
  );
}
