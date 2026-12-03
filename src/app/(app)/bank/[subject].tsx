import { Stack, useLocalSearchParams } from 'expo-router';
import { Check, Timer, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { usePracticeStats, useTopics, type Subject } from '@/lib/api/practiceSets';
import { useBegin } from '@/lib/practice/begin';

// A subject of the question bank: its topics to choose, then how to practise
// them: at one's own pace (each answer checked as you go) or as a Question
// Rush against the SAT's clock.

const NAME: Record<Subject, string> = { math: 'Math', english: 'Reading & Writing' };
/** The SAT's own pace: 64 min for 54 Reading and Writing questions, 70 for 44 Math ones. */
const SAT_PACE: Record<Subject, number> = { english: 71, math: 95 };
const OWN_PACE_MAX = 200;
type Difficulty = '' | 'easy' | 'medium' | 'hard';

export default function SubjectBankScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { subject: param } = useLocalSearchParams<{ subject: string }>();
  const subject: Subject = param === 'english' ? 'english' : 'math';
  const topics = useTopics();
  const stats = usePracticeStats();
  const { begin, busy, error } = useBegin();
  const [picked, setPicked] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('');
  const [unsolved, setUnsolved] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [choose, setChoose] = useState<string[] | null>(null); // the skills a mode is being chosen for ([] = all)
  const domains = topics.data?.[subject] ?? [];
  const solved = stats.data?.subjects[subject].skills ?? {};
  const allSkills = domains.flatMap((d) => d.skills).filter((s) => s.total > 0);
  const toggle = (skill: string) => setPicked((p) => (p.includes(skill) ? p.filter((x) => x !== skill) : [...p, skill]));
  const countOf = (skills: string[]) => {
    const list = skills.length ? allSkills.filter((s) => skills.includes(s.skill)) : allSkills;
    // Solved counts aren't split by difficulty: with both filters on, this is at most what comes.
    return list.reduce((n, s) => n + Math.max(0, (difficulty ? s[difficulty] : s.total) - (unsolved ? (solved[s.skill] ?? 0) : 0)), 0);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: NAME[subject] }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: picked.length ? 120 : 48, gap: 14 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Difficulty">
            {(
              [
                ['', 'Any difficulty'],
                ['easy', 'Easy'],
                ['medium', 'Medium'],
                ['hard', 'Hard'],
              ] as const
            ).map(([v, label]) => (
              <Chip key={v} label={label} selected={difficulty === v} onPress={() => setDifficulty(v)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Unsolved only" selected={unsolved} onPress={() => setUnsolved(!unsolved)} />
            <Chip label="Shuffled" selected={shuffle} onPress={() => setShuffle(!shuffle)} />
          </View>
          <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
            {shuffle ? 'Any order, like the test.' : 'Easy to hard: warm up, then climb.'} {unsolved ? 'Only what you haven’t got right yet.' : 'Solved ones may come again.'}
          </Text>
        </View>
        {error && <Notice tone="error" title="Couldn’t start the practice" message={error} />}

        <Card>
          <Text variant="headline" style={{ color: colors.ink }}>
            Practise every topic
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            All {allSkills.length} topics in {NAME[subject]}, {countOf([]).toLocaleString('en-US')} questions.
          </Text>
          <Button label="Start practice" variant="tonal" onPress={() => setChoose([])} disabled={busy || countOf([]) === 0} style={{ marginTop: 12 }} />
        </Card>

        {topics.isPending ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} height={44} radius={12} />)
        ) : topics.isError && !topics.data ? (
          <ErrorState title="Couldn’t load the topics" message={describeError(topics.error)} onRetry={() => topics.refetch()} retrying={topics.isFetching} />
        ) : (
          domains.map((d) => (
            <View key={d.domain} style={{ gap: 4, marginTop: 6 }}>
              <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, paddingHorizontal: 4, marginBottom: 4 }}>
                {d.domain}
              </Text>
              {d.skills.map((s) => {
                const on = picked.includes(s.skill);
                const done = solved[s.skill] ?? 0;
                return (
                  <Tappable
                    key={s.skill}
                    onPress={() => toggle(s.skill)}
                    disabled={s.total === 0}
                    radius={12}
                    surfaceStyle={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingVertical: 6, opacity: s.total === 0 ? 0.45 : 1 }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on, disabled: s.total === 0 }}
                    accessibilityLabel={`${s.skill}: ${done} of ${s.total} solved`}>
                    <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on ? colors.primary : colors.lineStrong, backgroundColor: on ? colors.primary : 'transparent' }}>
                      {on && <Icon as={Check} size={14} color={colors.onPrimary} strokeWidth={3.5} />}
                    </View>
                    <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
                      {s.skill}
                    </Text>
                    <View style={{ width: 56, height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' }}>
                      <View style={{ width: `${s.total ? (100 * done) / s.total : 0}%`, height: 6, backgroundColor: colors.fillGood }} />
                    </View>
                    <Text variant="caption" weight="medium" style={{ width: 52, textAlign: 'right', color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                      {done}/{s.total}
                    </Text>
                  </Tappable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      {/* What is chosen, and the way to start it, over the list. */}
      {picked.length > 0 && (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 28, backgroundColor: colors.ink, paddingLeft: 20, paddingRight: 6, paddingVertical: 6, elevation: 6, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}>
          <Text variant="subhead" weight="semiBold" style={{ flex: 1, color: colors.bg }}>
            {picked.length} {picked.length === 1 ? 'topic' : 'topics'} · {countOf(picked).toLocaleString('en-US')} questions
          </Text>
          <Pressable onPress={() => setPicked([])} hitSlop={6} accessibilityRole="button" accessibilityLabel="Clear the selection" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <Icon as={X} size={18} color={colors.bg} />
          </Pressable>
          <Pressable
            onPress={() => setChoose(picked)}
            disabled={busy || countOf(picked) === 0}
            accessibilityRole="button"
            accessibilityLabel="Start"
            style={({ pressed }) => ({ height: 44, paddingHorizontal: 22, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.engine, opacity: busy || countOf(picked) === 0 ? 0.5 : pressed ? 0.85 : 1 })}>
            <Text variant="callout" weight="bold" style={{ color: colors.onEngine }}>
              Start
            </Text>
          </Pressable>
        </View>
      )}

      {choose && (
        <ModeSheet
          subject={subject}
          available={countOf(choose)}
          onClose={() => setChoose(null)}
          onStart={(mode, count) => {
            setChoose(null);
            begin({ subject, skills: choose, difficulty: difficulty || 'mixed', count, mode, unsolved, shuffle, seconds_per_question: mode === 'rush' ? SAT_PACE[subject] : 0 });
          }}
        />
      )}
    </View>
  );
}

function ModeSheet({ subject, available, onClose, onStart }: { subject: Subject; available: number; onClose: () => void; onStart: (mode: 'own_pace' | 'rush', count: number) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [rushCount, setRushCount] = useState(Math.min(10, Math.max(5, available)));
  const pace = SAT_PACE[subject];
  const ownPace = Math.min(available, OWN_PACE_MAX);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 20, gap: 12 }}>
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong }} />
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, marginTop: 4 }}>
          How would you like to practise?
        </Text>
        <View style={{ borderRadius: 16, backgroundColor: colors.surface2, padding: 16, gap: 4 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            At your own pace
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Check each answer as you go and read its explanation. Up to {ownPace} questions, no clock.
          </Text>
          <Button label="Continue" onPress={() => onStart('own_pace', ownPace)} disabled={ownPace === 0} style={{ marginTop: 10 }} />
        </View>
        <View style={{ borderRadius: 16, backgroundColor: colors.surface2, padding: 16, gap: 4 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            Question Rush
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Race the clock at the SAT’s pace, {Math.floor(pace / 60)}:{String(pace % 60).padStart(2, '0')} a question. Answers are checked when you hand in.
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Questions in the rush">
            {[5, 10, 20, 30].map((n) => (
              <Chip key={n} label={String(n)} selected={rushCount === n} onPress={() => setRushCount(n)} />
            ))}
          </View>
          <Button label="Continue" variant="tonal" icon={Timer} onPress={() => onStart('rush', Math.max(1, Math.min(rushCount, available)))} disabled={available === 0} style={{ marginTop: 10 }} />
        </View>
      </View>
    </Modal>
  );
}
