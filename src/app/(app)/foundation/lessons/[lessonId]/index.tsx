import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowRight, Check, CheckCircle2, ChevronRight, History } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { LessonError, partLabel, partsOf, useSavedPart, type Part } from '@/components/foundation/lesson';
import { Icon } from '@/components/Icon';
import { Rich } from '@/components/lesson/Math';
import { Goals, Intro, LessonHead, Section, Vocabulary } from '@/components/lesson/Parts';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { lessonsById, mistakesLeft, useFoundationLesson, useFoundationMap, type LessonDetail, type FoundationMap } from '@/lib/api/foundation';

// A Foundation lesson's hub (the web's FoundationLesson, its Start part): the
// lesson's head (its number, title, unit and stop, minutes), whether it is
// done, where the student stopped last time, the parts of the lesson with how
// each stands, the goals, why it matters with links to the lessons it needs,
// and its words. Each step then has a screen of its own (./[part]), so a
// lesson of 300–800 formulas is never drawn at once.

export default function FoundationLessonHub() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { lessonId, step } = useLocalSearchParams<{ lessonId: string; step?: string }>();
  const lesson = useFoundationLesson(lessonId);
  const map = useFoundationMap();
  const d = lesson.data;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: d ? `Lesson ${d.lesson.number}` : 'Lesson' }} />
      <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 14 }}>
        {d ? (
          <Hub d={d} map={map.data} asked={step} />
        ) : lesson.isError ? (
          <LessonError err={lesson.error} onRetry={() => void lesson.refetch()} lock={lessonsById(map.data).get(lessonId)?.lock} />
        ) : (
          <>
            <Skeleton height={150} radius={16} />
            <Skeleton height={240} radius={16} />
            <Skeleton height={180} radius={16} />
          </>
        )}
      </ScrollView>
      {d && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bar, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 10 }}>
          <Button label={d.lesson.steps.length ? 'Start step 1' : 'Start'} icon={ArrowRight} onPress={() => openPart(d.lesson.id, partsOf(d)[0]!)} />
        </View>
      )}
    </View>
  );
}

const openPart = (lessonId: string, part: Part) => router.push({ pathname: '/foundation/lessons/[lessonId]/[part]', params: { lessonId, part } });

function Hub({ d, map, asked }: { d: LessonDetail; map: FoundationMap | undefined; asked?: string }) {
  const colors = useColors();
  const { saved } = useSavedPart(d.lesson.id);
  const parts = partsOf(d);
  const resume = saved && (parts as string[]).includes(saved) ? (saved as Part) : null;
  const p = d.progress;
  // A link to a part of the lesson (`?step=practice`, the web's address) opens it over the hub, once.
  const linked = asked && (parts as string[]).includes(asked) ? (asked as Part) : null;
  useEffect(() => {
    if (!linked) return;
    router.setParams({ step: undefined });
    openPart(d.lesson.id, linked);
  }, [linked, d.lesson.id]);
  return (
    <>
      <LessonHead d={d} map={map}>
        {d.state !== 'done' && lessonsById(map).get(d.lesson.id)?.taught_outside && (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 10 }}>
            <Icon as={History} size={17} color={colors.ink2} />
            <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
              Your group did this lesson before the app. You can read and practise it, but nothing is owed here.
            </Text>
          </View>
        )}
        {d.state === 'done' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 14, paddingVertical: 10 }}>
            <Icon as={CheckCircle2} size={17} color={colors.good} />
            <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
              You have done this lesson.
            </Text>
          </View>
        )}
        {resume && (
          <View style={{ borderRadius: 12, backgroundColor: colors.accentTint, paddingHorizontal: 14, paddingVertical: 10, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon as={History} size={17} color={colors.accent} />
              <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
                You stopped at {partLabel(resume)} last time.
              </Text>
            </View>
            <Button label="Go on there" icon={ArrowRight} onPress={() => openPart(d.lesson.id, resume)} style={{ alignSelf: 'flex-start' }} />
          </View>
        )}
      </LessonHead>

      <Section title="In this lesson">
        {parts.map((part, i) => {
          const step = part !== 'summary' && part !== 'practice' ? d.lesson.steps[Number(part) - 1] : undefined;
          const detail =
            part === 'practice'
              ? p
                ? `Level check ${p.level_check.passed ? 'passed' : p.level_check.best != null ? `best ${p.level_check.best}%` : 'not taken'} · Homework ${p.homework_core.final}/${p.homework_core.total}${mistakesLeft(p.homework) > 0 ? ` · ${mistakesLeft(p.homework)} to revise` : ''}`
                : 'Warm-up, class work, level check, homework'
              : part === 'summary'
                ? 'What to remember, and the SAT'
                : null;
          const finished = part === 'practice' && d.state === 'done';
          return (
            <Pressable
              key={part}
              onPress={() => openPart(d.lesson.id, part)}
              accessibilityRole="button"
              accessibilityLabel={`${partLabel(part)}${step ? `: ${step.title.replace(/\\\(|\\\)/g, '')}` : ''}${detail ? `. ${detail}` : ''}`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: finished ? colors.fillGood : colors.accentTint }}>
                {finished ? (
                  <Icon as={Check} size={14} color="#ffffff" strokeWidth={3} />
                ) : (
                  <Text variant="caption" weight="extraBold" style={{ color: colors.accent }}>
                    {step ? part : part === 'summary' ? 'S' : 'P'}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="micro" style={{ color: colors.ink3 }}>
                  {partLabel(part)}
                </Text>
                {step ? (
                  <Rich text={step.title} size={15} bold />
                ) : (
                  <Text variant="footnote" style={{ color: colors.ink2 }}>
                    {detail}
                  </Text>
                )}
              </View>
              <Icon as={ChevronRight} size={18} color={colors.ink3} />
            </Pressable>
          );
        })}
      </Section>
      <Goals d={d} />
      <Intro d={d} map={map} />
      <Vocabulary d={d} />
    </>
  );
}
