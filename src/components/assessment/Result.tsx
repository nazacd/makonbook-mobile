import { router } from 'expo-router';
import { Check, ChevronDown, ChevronUp, Lightbulb, Lock, RotateCcw, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ReportIssue } from '@/components/practice/ReportIssue';
import { RichContent } from '@/components/practice/RichContent';
import { ProgressRing } from '@/components/Progress';
import { Text } from '@/components/Text';
import { MakoRow } from '@/components/tutor/MakoRow';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useStartAssignment } from '@/lib/api/assignments';
import { describeError } from '@/lib/api/errors';
import { useStartAssessment, type Assessment, type AssessmentQuestion, type AssessmentResult } from '@/lib/api/roadmaps';
import { dueLong } from '@/lib/assignments/format';
import { useBegin } from '@/lib/practice/begin';
import type { PackageImage } from '@/lib/practice/types';
import { partsOfOwn } from '@/lib/sets/types';

import { useImages } from './Run';

// A set handed in: the score, passed or not, and every question with the
// right answer and its explanation (the ones missed open by themselves). A
// competition attempt shows its score only until the competition ends.

const LETTERS = ['A', 'B', 'C', 'D'];

export function Result({ a }: { a: Assessment }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const r = a.result!;
  const { images, links } = useImages(a);
  const again = useStartAssessment(a.roadmap_id ?? '', a.lesson_id ?? '');
  const againAssigned = useStartAssignment();
  const open = (n: Assessment) => router.replace({ pathname: '/assessment/[id]', params: { id: n.id } });
  const retake = () => (a.assignment ? againAssigned.mutate(a.assignment.id, { onSuccess: open }) : again.mutate({ kind: 'level_check' }, { onSuccess: open }));
  const retaking = again.isPending || againAssigned.isPending;
  const retakeError = again.error ?? againAssigned.error;
  const practiceAgain = useBegin();
  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const level = a.kind === 'level_check';
  const practice = a.kind === 'practice';
  const comp = a.competition;
  // Until the competition ends, a finished attempt shows its score only.
  const hidden = !!comp && !comp.ended;
  const verdict = comp ? (hidden ? 'Handed in' : 'Final result') : practice ? (r.percent >= 80 ? 'Strong work' : r.percent >= 50 ? 'Good practice' : 'Keep going') : level ? (r.passed ? 'Passed' : 'Not yet') : 'Homework done';
  const line = comp
    ? hidden
      ? `Answers and explanations open when the competition ends, ${dueLong(comp.ends_at)}.`
      : 'Every question is below with its answer and explanation.'
    : practice
      ? 'Every question is below with its explanation. The ones you missed are the ones to look at.'
      : level && !r.passed
        ? '70% passes. Read the explanations below, then try again with new questions.'
        : r.lesson_done
          ? 'Lesson complete: the next one is open on your map.'
          : level
            ? 'Now finish the homework to complete the lesson.'
            : 'Its mistakes are below, with explanations.';

  return (
    // The status bar's strip stays the screen's own colour: this screen has no bar of its own, and the
    // answers scrolled up under the clock and the battery.
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row' }}>
          <Pressable onPress={done} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
            <Icon as={X} size={22} color={colors.ink} />
          </Pressable>
        </View>
        <Card tint={!level || r.passed ? 'green' : 'primary'}>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text variant="micro" style={{ color: colors.ink3 }}>
              {comp ? comp.title : practice ? 'Practice set complete' : level ? 'Level check complete' : 'Homework complete'}
            </Text>
            <View style={{ marginTop: 10 }}>
              <ProgressRing value={r.percent / 100} size={132} stroke={10} fill={!level || r.passed ? 'fillGood' : 'primary'} accessibilityLabel={`${r.percent}%`}>
                <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 34, letterSpacing: -1, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {r.percent}%
                </Text>
              </ProgressRing>
            </View>
            <Text variant="title" accessibilityRole="header" style={{ color: colors.title, marginTop: 6 }}>
              {verdict}
            </Text>
            <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center' }}>
              {r.correct} of {r.total} right. {line}
            </Text>
          </View>
          <View style={{ gap: 8, marginTop: 18 }}>
            <Button label="Done" onPress={done} />
            {!comp && !practice && ((level && !r.passed) || a.assignment) && <Button label="Try again" variant="secondary" icon={RotateCcw} onPress={retake} loading={retaking} />}
            {practice && a.practice && a.questions.length > 1 && (
              <Button
                label="New set, same topics"
                variant="secondary"
                icon={RotateCcw}
                loading={practiceAgain.busy}
                onPress={() => {
                  const p = a.practice!;
                  done();
                  practiceAgain.begin({ subject: p.subject, skills: p.skills, difficulty: p.difficulty, count: Math.min(a.questions.length, p.mode === 'own_pace' ? 200 : 50), seconds_per_question: p.seconds_per_question, mode: p.mode });
                }}
              />
            )}
            {practiceAgain.error && <Notice tone="error" message={practiceAgain.error} />}
            {retakeError && <Notice tone="error" message={describeError(retakeError)} />}
          </View>
        </Card>

        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, marginTop: 8 }}>
          Your answers
        </Text>
        {hidden ? (
          <Card>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Icon as={Lock} size={18} color={colors.ink3} />
              <Text variant="subhead" style={{ flex: 1, color: colors.ink2 }}>
                Others are still taking part, so the answers stay closed until {dueLong(comp!.ends_at)}.
              </Text>
            </View>
          </Card>
        ) : (
          a.questions.map((q, k) => <Review key={q.id} assessment={a.id} q={q} n={k + 1} item={r.items.find((x) => x.question_id === q.id)} images={images} links={links} />)
        )}
      </ScrollView>
    </View>
  );
}

function Review({ assessment, q, n, item, images, links }: { /** The set it was in: a report names it. */ assessment: string; q: AssessmentQuestion; n: number; item?: AssessmentResult['items'][number]; images: Record<string, PackageImage>; links: Record<string, string> }) {
  const colors = useColors();
  const ok = !!item?.correct;
  const [open, setOpen] = useState(!ok);
  const summary = `${item?.given ? `You: ${item.given}` : 'Blank'} · Answer: ${item?.correct_answer ?? ''}`;
  return (
    <Card padding={0}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Question ${n}, ${ok ? 'right' : 'wrong'}. ${summary}`}
        style={({ pressed }) => ({ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? colors.goodTint : colors.badTint }}>
          <Icon as={ok ? Check : X} size={16} color={ok ? colors.good : colors.bad} strokeWidth={3} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            Question {n}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {summary}
          </Text>
        </View>
        <Icon as={open ? ChevronUp : ChevronDown} size={18} color={colors.ink3} />
      </Pressable>
      {open && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.lineSoft, padding: 14, gap: 12 }}>
          {/* A teacher's own question: the value is right, the work isn't finished. Said kindly, before anything else. */}
          {!!item?.note && (
            <View style={{ flexDirection: 'row', gap: 10, borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 12, paddingVertical: 10 }}>
              <View style={{ marginTop: 1 }}>
                <Icon as={Lightbulb} size={17} color={colors.watch} />
              </View>
              <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
                {item.note}
              </Text>
            </View>
          )}
          {!!q.passage && <RichContent text={q.passage} images={images} links={links} fontSize={14} color={colors.ink2} />}
          <RichContent text={q.stem} images={images} links={links} />
          {q.type === 'mcq' && q.choices && (
            <View style={{ gap: 6 }}>
              {LETTERS.filter((l) => q.choices![l] != null).map((l) => {
                const right = l === item?.correct_answer;
                const mine = l === item?.given;
                return (
                  <View
                    key={l}
                    accessible
                    accessibilityLabel={`${l}${right ? ', the right answer' : mine ? ', your answer' : ''}`}
                    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderColor: right ? colors.good : mine ? colors.bad : colors.line, backgroundColor: right ? colors.goodTint : mine ? colors.badTint : 'transparent' }}>
                    <Text variant="callout" weight="bold" style={{ color: colors.ink }}>
                      {l}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <RichContent text={q.choices![l]} images={images} links={links} displayMath fontSize={15} />
                    </View>
                    {(right || mine) && <Icon as={right ? Check : X} size={16} color={right ? colors.good : colors.bad} strokeWidth={3} />}
                  </View>
                );
              })}
            </View>
          )}
          {!!item?.explanation && (
            <View style={{ borderRadius: 12, borderLeftWidth: 4, borderLeftColor: colors.info, backgroundColor: colors.infoTint, padding: 12, gap: 6 }}>
              <Text variant="micro" style={{ color: colors.info }}>
                Explanation
              </Text>
              <RichContent text={item.explanation} images={images} links={links} fontSize={15} />
            </View>
          )}
          {/* Mako the tutor: explain it, why this choice, solve it together, or a new question like it. */}
          <MakoRow target={{ questionId: q.id, assessmentId: assessment, letters: q.choices ? Object.keys(q.choices) : [] }} />
          {/* Something wrong with the question itself: to the people who keep the bank. A teacher's own question has none: they ask the teacher. */}
          {!partsOfOwn(q).own && (
            <View style={{ alignSelf: 'flex-start' }}>
              <ReportIssue question={{ assessment, id: q.id }} />
            </View>
          )}
        </View>
      )}
    </Card>
  );
}
