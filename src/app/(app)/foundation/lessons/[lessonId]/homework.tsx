import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { MistakeCard } from '@/components/foundation/Mistakes';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { lessonsById, plainText, useFoundationMap, useLessonHomework, type LessonHomework } from '@/lib/api/foundation';

// "Revise your mistakes" (the API's spec 43.1): the exercises of a lesson's
// core homework that ended wrong, one open at a time, each with its solution,
// Mako and three similar problems (components/foundation/Mistakes). When all
// are done the homework is done in the app, which is what the support teacher
// sees at the next lesson.
export default function ReviseMistakesScreen() {
  const colors = useColors();
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const q = useLessonHomework(lessonId);
  const lesson = lessonsById(useFoundationMap().data).get(lessonId);
  const [pulling, setPulling] = useState(false);
  const h = q.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            void q.refetch().finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Stack.Screen options={{ title: 'Revise your mistakes' }} />
      {h ? (
        <Homework h={h} title={lesson ? `Lesson ${lesson.number}: ${plainText(lesson.title)}` : 'Homework'} />
      ) : q.isError ? (
        q.error instanceof ApiError && q.error.status === 404 ? (
          <Notice tone="info" message="There is nothing to revise here." />
        ) : (
          <ErrorState title="Couldn’t load your homework" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <>
          <Skeleton height={96} radius={16} />
          <Skeleton height={320} radius={16} />
          <Skeleton height={60} radius={16} />
        </>
      )}
    </ScrollView>
  );
}

function Homework({ h, title }: { h: LessonHomework; title: string }) {
  const colors = useColors();
  const p = h.progress;
  const done = h.mistakes.filter((m) => m.done).length;
  // The first one still to do is open until the student chooses another (or closes it).
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const open = chosen === undefined ? h.mistakes.find((m) => !m.done)?.item : chosen;
  const unfinished = p.final < p.total;
  return (
    <>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: p.done_in_app ? 'transparent' : colors.line, backgroundColor: p.done_in_app ? colors.goodTint : colors.surface, padding: 16, gap: 10 }}>
        <Text variant="footnote" weight="semiBold" style={{ color: colors.ink2 }}>
          {title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {p.done_in_app && <Icon as={CheckCircle2} size={22} color={colors.good} />}
          <Text variant="title3" accessibilityRole="header" style={{ flex: 1, color: colors.ink }}>
            {p.done_in_app ? 'Homework done' : h.mistakes.length === 0 ? 'No mistakes to revise' : `${done} of ${h.mistakes.length} ${h.mistakes.length === 1 ? 'mistake' : 'mistakes'} done`}
          </Text>
        </View>
        {!p.done_in_app && h.mistakes.length > 0 && <ProgressBar value={done / h.mistakes.length} fill={done === h.mistakes.length ? 'fillGood' : 'primary'} />}
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {p.done_in_app
            ? h.mistakes.length > 0
              ? 'Every exercise is done and every mistake is put right. You can look at them again any time.'
              : 'Every exercise is done, and none of them needs another look.'
            : h.mistakes.length > 0
              ? `Everyone gets some wrong. For each one: see the solution, ${p.mako_required ? 'go over it with Mako, ' : ''}then get three like it right.`
              : 'An exercise that ends wrong shows up here, with help to put it right.'}
        </Text>
      </View>
      {unfinished && (
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 10 }}>
          <Text variant="subhead" style={{ color: colors.ink }}>
            {p.total - p.final === 1 ? 'One exercise of the homework is' : `${p.total - p.final} exercises of the homework are`} still to do.
          </Text>
          <Button label="Go to the homework" variant="tonal" onPress={() => router.push({ pathname: '/foundation/lessons/[lessonId]/[part]', params: { lessonId: h.lesson, part: 'practice' } })} style={{ alignSelf: 'flex-start' }} />
        </View>
      )}
      {h.mistakes.map((m, i) => (
        <MistakeCard key={m.item} h={h} m={m} n={i + 1} open={open === m.item} onToggle={() => setChosen(open === m.item ? null : m.item)} />
      ))}
    </>
  );
}
