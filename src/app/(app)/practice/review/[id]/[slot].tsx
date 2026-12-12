import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, Users, X } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ReportIssue } from '@/components/practice/ReportIssue';
import { RichContent } from '@/components/practice/RichContent';
import { ProgressBar } from '@/components/Progress';
import { Text } from '@/components/Text';
import { AskLater } from '@/components/training/AskLater';
import { MakoRow } from '@/components/tutor/MakoRow';
import { useColors } from '@/design/colors';
import { correctRate, useQuestionStats } from '@/lib/api/learning';
import { useMe } from '@/lib/api/queries';
import { isCorrect, slotKey } from '@/lib/practice/grade';
import { useLocalAttempts, usePackage } from '@/lib/practice/hooks';
import type { Answered } from '@/lib/practice/mistakes';
import { stagesOf, SUBJECT_LABEL } from '@/lib/practice/run';

// One question of a finished attempt: the student's answer, the right one,
// and why; how many students got it right (once enough have answered); and two
// things to do about it: park it to ask in class, or report that something is
// wrong with it.
export default function PracticeReviewScreen() {
  const colors = useColors();
  const { id, slot } = useLocalSearchParams<{ id: string; slot: string }>();
  const insets = useSafeAreaInsets();
  const student = useMe().data?.kind === 'student';
  const attempt = useLocalAttempts().data?.find((a) => a.id === id);
  const pkg = usePackage(attempt?.code ?? '', attempt?.version);
  const stats = useQuestionStats(attempt?.code);
  if (!attempt || !pkg.data) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg, paddingHorizontal: 24 }}>
        <Notice tone="error" message="This question isn’t on this phone any more." />
      </View>
    );
  }

  // Every question of the attempt in order, to step through them.
  const all = stagesOf(pkg.data, attempt.sections).flatMap((stage) => stage.module.questions.map((q) => ({ stage, q, key: slotKey(stage.subject, stage.module.module, q.position) })));
  const at = all.findIndex((x) => x.key === slot);
  const item = all[at];
  if (!item) return null;
  const { stage, q } = item;
  const given = attempt.answers.find((a) => slotKey(a.subject, a.module, a.position) === slot)?.answer ?? null;
  const right = isCorrect(q, given);
  const key = q.type === 'mcq' ? q.correct : (q.accepted ?? []).join(', ');
  const open = (i: number) => router.setParams({ slot: all[i]!.key });
  const rate = correctRate(stats.data?.get(q.id));
  // The question as the Training Hall knows it, for parking it.
  const answered: Answered = { id: q.id, attemptId: attempt.id, code: attempt.code, title: attempt.title, version: attempt.version, subject: stage.subject, module: stage.module.module, position: q.position, domain: q.domain, skill: q.skill, difficulty: q.difficulty, given, correct: right, at: attempt.finished_at, question: q, pkg: pkg.data };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: `Question ${q.position}` }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ gap: 14, paddingHorizontal: 16, paddingBottom: 24, paddingTop: 12 }} key={slot}>
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          {SUBJECT_LABEL[stage.subject]} · Module {stage.module.module} · {q.skill}
          {q.difficulty ? ` · ${q.difficulty[0]!.toUpperCase()}${q.difficulty.slice(1)}` : ''}
        </Text>
        {/* The verdict: when right, just the answer. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {right ? (
            <Chip label={`Correct · ${key}`} tone="good" icon={Check} />
          ) : (
            <>
              {given ? <Chip label={`Your answer ${given}`} tone="bad" icon={X} /> : <Chip label="Left blank" />}
              <Chip label={`Correct ${key}`} tone="good" icon={Check} />
            </>
          )}
        </View>
        {rate != null && (
          <View accessible accessibilityLabel={`${Math.round(rate * 100)} percent of students got this right`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon as={Users} size={16} color={colors.ink2} />
            <View style={{ flex: 1 }}>
              <ProgressBar value={rate} height={6} fill={rate >= 0.7 ? 'fillGood' : rate >= 0.4 ? 'fillWatch' : 'fillBad'} />
            </View>
            <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
              {Math.round(rate * 100)}% got it right
            </Text>
          </View>
        )}

        {q.passage ? (
          <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 }}>
            <RichContent text={q.passage} images={pkg.data.images} />
          </View>
        ) : null}
        <RichContent text={q.stem} images={pkg.data.images} fontSize={17} />
        {q.choices &&
          (['A', 'B', 'C', 'D'] as const)
            .filter((l) => q.choices![l] != null)
            .map((l) => {
              const correct = l === q.correct;
              const chosen = l === given;
              return (
                <View
                  key={l}
                  accessible
                  accessibilityLabel={`Choice ${l}${correct ? ', correct' : chosen ? ', your answer, wrong' : ''}`}
                  style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: correct || chosen ? 2 : 1, borderColor: correct ? colors.good : chosen ? colors.bad : colors.line, backgroundColor: correct ? colors.goodTint : chosen ? colors.badTint : colors.surface }}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: correct || chosen ? 0 : 1, borderColor: colors.lineStrong, backgroundColor: correct ? colors.good : chosen ? colors.bad : 'transparent' }}>
                    <Text variant="subhead" weight="bold" style={{ color: correct || chosen ? '#ffffff' : colors.ink }}>
                      {l}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <RichContent text={q.choices![l]!} images={pkg.data!.images} displayMath />
                  </View>
                  {correct ? <Icon as={Check} size={20} strokeWidth={2.25} color={colors.good} /> : chosen ? <Icon as={X} size={20} strokeWidth={2.25} color={colors.bad} /> : null}
                </View>
              );
            })}

        <View style={{ borderRadius: 16, borderLeftWidth: 3, borderLeftColor: colors.info, backgroundColor: colors.surface, padding: 14, gap: 6 }}>
          <Text variant="micro" accessibilityRole="header" style={{ color: colors.info }}>
            Why
          </Text>
          <RichContent text={q.explanation} images={pkg.data.images} fontSize={16} color={colors.ink} />
        </View>

        {/* Mako the tutor: explain it, why this choice, solve it together, or a new question like it (not one with a figure). */}
        {student && <MakoRow key={q.id} target={{ questionId: q.id, picked: given ?? undefined, letters: q.choices ? Object.keys(q.choices) : [] }} remix={q.figures.length === 0} />}

        {/* What to do about it: bring it to class, or say something is wrong with the question. */}
        {student && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <AskLater item={answered} />
            <ReportIssue question={{ code: attempt.code, version: attempt.version, subject: stage.subject, module: stage.module.module, position: q.position, id: q.id }} />
          </View>
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
        <Button label="Back" variant="plain" icon={ArrowLeft} onPress={() => open(at - 1)} disabled={at === 0} />
        <Text variant="footnote" style={{ color: colors.ink2, flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
          {at + 1} of {all.length}
        </Text>
        <Button label={at < all.length - 1 ? 'Next' : 'Done'} variant={at < all.length - 1 ? 'tonal' : 'primary'} icon={at < all.length - 1 ? ArrowRight : Check} onPress={at < all.length - 1 ? () => open(at + 1) : () => router.back()} />
      </View>
    </View>
  );
}
