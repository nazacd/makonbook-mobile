import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, Check, ChevronDown, ChevronUp, ClipboardCheck, Clock, Lightbulb, ListChecks, NotebookPen, RotateCcw, Target, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { RichContent } from '@/components/practice/RichContent';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useLesson, useRoadmap, useStartAssessment, type Example, type LessonDetail } from '@/lib/api/roadmaps';
import { useOldFoundation } from '@/lib/roadmap/courses';

// A lesson: what you'll be able to do, the notes, worked examples, the
// mistakes people make, then the level check (70 % to pass) and the
// homework. The lesson is done once both are; the next one opens. The old
// Foundation roadmap's lessons lead to the new course while it is on.

const NO_IMAGES = {};

export default function RoadmapLessonScreen() {
  const colors = useColors();
  const { id, lessonId } = useLocalSearchParams<{ id: string; lessonId: string }>();
  const roadmap = useRoadmap(id);
  const lesson = useLesson(id, lessonId);
  const code = lesson.error instanceof ApiError ? lesson.error.code : null;
  const replaced = useOldFoundation(id);
  if (replaced) return <Redirect href="/foundation" />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}>
      <Stack.Screen options={{ title: 'Lesson' }} />
      {lesson.data ? (
        <Lesson d={lesson.data} roadmapId={id} subject={roadmap.data?.subject} />
      ) : lesson.isError ? (
        <>
          <Notice
            tone={code === 'lesson_locked' || code === 'enrolled_only' ? 'info' : 'error'}
            message={code === 'lesson_locked' ? 'Finish the lesson before this one to open it.' : code === 'enrolled_only' ? 'This part of the journey is for SATMAKON students. Enrol to continue.' : describeError(lesson.error)}
          />
          <Button label="Back" variant="secondary" onPress={() => router.back()} />
        </>
      ) : (
        <Skeleton height={420} radius={20} />
      )}
    </ScrollView>
  );
}

function Lesson({ d, roadmapId, subject }: { d: LessonDetail; roadmapId: string; subject?: string }) {
  const colors = useColors();
  const { lesson: l, level_check: lc, homework } = d;
  const hwDone = homework.filter((h) => h.done).length;
  // One main action on the page: the level check until it is passed, then the first homework not done.
  const nextHomework = homework.find((h) => !h.done)?.index;
  return (
    <>
      <Card tint="teal">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {subject && <Chip tone={subject === 'math' ? 'math' : 'english'} label={subject === 'math' ? 'Math' : 'English'} />}
          {l.skills.map((s) => (
            <Chip key={s} label={s} />
          ))}
          <Chip icon={Clock} label={`${l.minutes} min`} />
        </View>
        <Text variant="title" accessibilityRole="header" style={{ color: colors.title, marginTop: 12 }}>
          {l.title}
        </Text>
        <View style={{ gap: 10, marginTop: 14 }}>
          <Step done={lc.passed} label="Level check" detail={lc.passed ? `Passed${lc.best != null ? ` · ${lc.best}%` : ''}` : lc.best != null ? `Best ${lc.best}% · ${lc.pass_percent}% to pass` : `${lc.pass_percent}% to pass`} />
          <Step done={hwDone === homework.length} label="Homework" detail={`${hwDone} of ${homework.length} done`} />
        </View>
        {l.status === 'done' && (
          <Text variant="footnote" weight="semiBold" style={{ color: colors.good, marginTop: 12 }}>
            Lesson complete. The next one is open.
          </Text>
        )}
      </Card>

      <Part icon={Target} title="By the end of this lesson">
        <View style={{ gap: 8 }}>
          {l.objectives.map((o, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ paddingTop: 3 }}>
                <Icon as={Check} size={17} color={colors.good} strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1 }}>
                <RichContent text={o.replace(/^Students can /, 'You can ')} images={NO_IMAGES} />
              </View>
            </View>
          ))}
        </View>
      </Part>

      <Part icon={NotebookPen} title="Notes">
        <RichContent text={l.notes} images={NO_IMAGES} />
      </Part>

      {l.examples.length > 0 && (
        <Part icon={Lightbulb} title="Worked examples">
          <View style={{ gap: 12 }}>
            {l.examples.map((e, i) => (
              <ExampleCard key={i} e={e} n={i + 1} />
            ))}
          </View>
        </Part>
      )}

      {l.common_mistakes.length > 0 && (
        <Part icon={AlertTriangle} title="Common mistakes">
          <View style={{ gap: 10 }}>
            {l.common_mistakes.map((m, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, borderRadius: 12, backgroundColor: colors.watchTint, padding: 12 }}>
                <View style={{ paddingTop: 2 }}>
                  <Icon as={AlertTriangle} size={16} color={colors.watch} />
                </View>
                <View style={{ flex: 1 }}>
                  <RichContent text={m} images={NO_IMAGES} fontSize={15} />
                </View>
              </View>
            ))}
          </View>
        </Part>
      )}

      <Part icon={ClipboardCheck} title="Level check" right={`${lc.questions} questions · ${lc.pass_percent}% to pass`}>
        <AssessmentRow
          roadmapId={roadmapId}
          lessonId={l.id}
          kind={{ kind: 'level_check' }}
          title="Show what you’ve learnt"
          detail={lc.passed ? `Passed with ${lc.best}%. Retake it any time for practice.` : lc.attempts.length ? `Best so far ${lc.best}%. Each retake has new questions.` : `${lc.questions} questions: ${mixText(lc.mix)}.`}
          state={lc.open ? 'continue' : lc.passed ? 'again' : lc.attempts.length ? 'retake' : 'start'}
          done={lc.passed}
          main={!lc.passed}
          openId={lc.open?.id ?? null}
          lastId={lc.attempts[0]?.id ?? null}
        />
      </Part>

      <Part icon={ListChecks} title="Homework" right={`${hwDone}/${homework.length} done`}>
        <View style={{ gap: 10 }}>
          {homework.map((h) => (
            <AssessmentRow
              key={h.index}
              roadmapId={roadmapId}
              lessonId={l.id}
              kind={{ kind: 'homework', index: h.index }}
              title={h.title}
              detail={`${h.questions} questions · ${h.difficulty}${h.attempt ? ` · last ${h.attempt.percent}%` : ''}`}
              state={h.open ? 'continue' : h.done ? 'again' : 'start'}
              done={h.done}
              main={lc.passed && h.index === nextHomework}
              openId={h.open?.id ?? null}
              lastId={h.attempt?.id ?? null}
            />
          ))}
        </View>
      </Part>
    </>
  );
}

const mixText = (m: { easy: number; medium: number; hard: number }) =>
  (['easy', 'medium', 'hard'] as const)
    .filter((k) => m[k] > 0)
    .map((k) => `${m[k]} ${k}`)
    .join(', ');

function Step({ done, label, detail }: { done: boolean; label: string; detail: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${detail}${done ? ', done' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, padding: 12, backgroundColor: done ? colors.goodTint : colors.surface2 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? colors.fillGood : 'transparent', borderWidth: done ? 0 : 2, borderColor: colors.lineStrong }}>
        {done && <Icon as={Check} size={16} color="#ffffff" strokeWidth={3} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="headline" style={{ color: colors.ink }}>
          {label}
        </Text>
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {detail}
        </Text>
      </View>
    </View>
  );
}

function Part({ icon, title, right, children }: { icon: LucideIcon; title: string; right?: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <View style={{ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
          <Icon as={icon} size={17} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
            {title}
          </Text>
          {right && (
            <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
              {right}
            </Text>
          )}
        </View>
      </View>
      {children}
    </Card>
  );
}

function ExampleCard({ e, n }: { e: Example; n: number }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
      <View style={{ padding: 14, gap: 6 }}>
        <Text variant="micro" style={{ color: colors.ink3 }}>
          Example {n}
        </Text>
        <RichContent text={e.problem} images={NO_IMAGES} />
      </View>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
        <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
          {open ? 'Hide the solution' : 'Show the solution'}
        </Text>
        <Icon as={open ? ChevronUp : ChevronDown} size={17} color={colors.accent} />
      </Pressable>
      {open && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface2, padding: 14, gap: 10 }}>
          {e.steps.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
                <Text variant="caption" weight="bold" style={{ color: colors.accent }}>
                  {i + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <RichContent text={s} images={NO_IMAGES} fontSize={15} />
              </View>
            </View>
          ))}
          <View style={{ borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 12, paddingVertical: 8, gap: 4 }}>
            <Text variant="micro" style={{ color: colors.good }}>
              Answer
            </Text>
            <RichContent text={e.answer} images={NO_IMAGES} />
          </View>
        </View>
      )}
    </View>
  );
}

function AssessmentRow({
  roadmapId,
  lessonId,
  kind,
  title,
  detail,
  state,
  done,
  main = false,
  openId,
  lastId,
}: {
  roadmapId: string;
  lessonId: string;
  kind: { kind: 'level_check' } | { kind: 'homework'; index: number };
  title: string;
  detail: string;
  state: 'start' | 'continue' | 'retake' | 'again';
  done: boolean;
  /** The page's next step: its button is the filled one. */
  main?: boolean;
  openId: string | null;
  lastId: string | null;
}) {
  const colors = useColors();
  const start = useStartAssessment(roadmapId, lessonId);
  const label = { start: 'Let’s start', continue: 'Continue', retake: 'Try again', again: 'Practise again' }[state];
  const open = (id: string) => router.push({ pathname: '/assessment/[id]', params: { id } });
  const go = () => (openId ? open(openId) : start.mutate(kind, { onSuccess: (a) => open(a.id) }));
  return (
    <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, borderLeftWidth: 4, borderLeftColor: done ? colors.fillGood : colors.primary, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text variant="headline" style={{ flex: 1, color: colors.ink }}>
          {title}
        </Text>
        {done && (
          <View>
            <Chip label="Done" tone="good" />
          </View>
        )}
      </View>
      <Text variant="footnote" style={{ color: colors.ink2, marginTop: -6 }}>
        {detail}
      </Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label={label} variant={state === 'again' ? 'secondary' : main ? 'primary' : 'tonal'} icon={state === 'again' || state === 'retake' ? RotateCcw : undefined} onPress={go} loading={start.isPending} style={{ flex: 1 }} />
        {lastId && !openId && <Button label="Last result" variant="plain" onPress={() => open(lastId)} />}
      </View>
      {start.isError && (
        <Text variant="footnote" style={{ color: colors.bad }}>
          {start.error instanceof ApiError && start.error.code === 'no_questions' ? 'There are no questions for this yet. Please try again later.' : describeError(start.error)}
        </Text>
      )}
    </View>
  );
}
