import { router, Stack, useLocalSearchParams } from 'expo-router';
import { BookOpen, CheckCircle2, ChevronRight, ClipboardCheck, Lock, Repeat2, RotateCcw, Sparkles, Users, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip, type ChipTone } from '@/components/Chip';
import { openAttempt, STOP_NOT_STARTED } from '@/components/foundation/route';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { plainText, useExtraStop, useStartAttempt, type PracticeStatus, type StopKind, type StudentExtraStop } from '@/lib/api/foundation';

// An extra stop of the student's group (the API's spec 42.5; the web's
// /foundation/extra-stops/:id, where the notifications link): a revision stop
// the teacher added after a lesson, made by the app from the group's work.
// Three parts, each an attempt in the course's practice screens
// (foundation/attempts/[id]): the review (the lesson's exercises the group got
// wrong most often, at one's own pace, each answer shown once it is final),
// a fresh set (unused exercises of the same sets), and a new level check
// (unseen exercises of the same kind, with the lesson's pass mark; passing it
// passes the lesson's level check too). It is locked `not_started` until the
// teacher starts it, or marks the place before it done.

export default function ExtraStopScreen() {
  const colors = useColors();
  const { stopId } = useLocalSearchParams<{ stopId: string }>();
  const q = useExtraStop(stopId);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}>
      <Stack.Screen options={{ title: q.data?.number != null ? `Extra stop ${q.data.number}` : 'Extra stop' }} />
      {q.data ? (
        <Stop s={q.data} />
      ) : q.isError ? (
        q.error instanceof ApiError && q.error.status === 404 ? (
          <View style={{ gap: 12 }}>
            <Notice tone="info" title="Not here any more" message="This extra stop isn’t on your course now. Your teacher may have taken it out." />
            <Button label="Back to the course" variant="secondary" onPress={() => router.navigate('/foundation')} />
          </View>
        ) : (
          <ErrorState title="Couldn’t open this extra stop" message={describeError(q.error)} onRetry={() => q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <>
          <Skeleton height={150} radius={20} />
          <Skeleton height={120} radius={16} />
          <Skeleton height={120} radius={16} />
        </>
      )}
    </ScrollView>
  );
}

/**
 * Whether the stop's level check counts for the lesson's (the API's
 * `counts_for_lesson`: at least two thirds of the lesson's questions, passed
 * with its mark, all new to the student), in words; an API before it gets the
 * rule.
 */
function counts(s: StudentExtraStop): string {
  if (s.counts_for_lesson == null) return `Passing it also passes lesson ${s.lesson}’s level check when it is as long as the lesson’s and all new to you.`;
  if (s.counts_for_lesson) return `Pass it with every question new to you, and lesson ${s.lesson}’s level check counts as passed too.`;
  return `Practice only: it has ${s.level_check_size} ${s.level_check_size === 1 ? 'question' : 'questions'}, and ${s.level_check_needed} are needed to count for lesson ${s.lesson}’s level check.`;
}

type Row = { kind: StopKind; icon: LucideIcon; title: string; detail: string; n: number };

function Stop({ s }: { s: StudentExtraStop }) {
  const colors = useColors();
  const start = useStartAttempt();
  const [startedKind, setStartedKind] = useState<StopKind | null>(null);
  const locked = s.state === 'locked';
  const p = s.progress;
  const lc = p?.level_check;
  const status = (k: StopKind): PracticeStatus | undefined => p?.practice[k];
  const begin = (kind: StopKind) => {
    setStartedKind(kind);
    start.mutate({ kind, place: s.id }, { onSuccess: (a) => openAttempt(a.id) });
  };
  const rows: Row[] = [
    { kind: 'stop_review', icon: RotateCcw, title: 'Review', detail: `${s.review} ${s.review === 1 ? 'exercise' : 'exercises'} your group got wrong most often. Each answer shows once you finish it.`, n: s.review },
    { kind: 'stop_fresh', icon: Sparkles, title: 'Fresh set', detail: `${s.fresh} new ${s.fresh === 1 ? 'exercise' : 'exercises'} of the same kinds, at your own pace.`, n: s.fresh },
    { kind: 'stop_level_check', icon: ClipboardCheck, title: 'New level check', detail: `${s.level_check} new ${s.level_check === 1 ? 'question' : 'questions'}, ${s.pass_percent}% to pass. ${counts(s)}`, n: s.level_check },
  ];
  const startError = start.error ? (start.error instanceof ApiError && start.error.code === 'no_items' ? 'This part has no exercises.' : describeError(start.error)) : null;
  const here = s.group_state === 'learning';

  return (
    <>
      {/* The stop's own night, as on the map, with the revision colour. */}
      <View style={{ borderRadius: 20, backgroundColor: '#0d1b33', padding: 18, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 3, alignItems: 'center', justifyContent: 'center', borderColor: s.state === 'done' ? '#ffe08a' : '#cfe3ff', backgroundColor: s.state === 'done' ? '#e2ac34' : '#ffffff' }}>
            <Icon as={Repeat2} size={22} color={s.state === 'done' ? '#3a2600' : '#0d1b33'} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="micro" style={{ color: '#f6c343' }}>
              {s.number != null ? `Extra stop ${s.number} after lesson ${s.lesson}` : `Extra stop after lesson ${s.lesson}`}
            </Text>
            <Text variant="title2" accessibilityRole="header" style={{ color: '#ffffff' }}>
              {plainText(s.lesson_title)}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon as={Users} size={14} color="rgba(255,255,255,0.75)" />
          <Text variant="footnote" style={{ color: 'rgba(255,255,255,0.75)', flexShrink: 1 }}>
            {here ? 'Your class is on this stop now' : s.group_state === 'done' ? 'Your class has done it' : 'Added for your group'}
          </Text>
        </View>
        <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.85)' }}>
          A revision stop your teacher added for the group: what the group missed most, a fresh set, then a new level check.
        </Text>
      </View>

      {locked ? (
        <Notice tone="info" title="Not started yet" message={s.lock === 'not_started' ? `${STOP_NOT_STARTED} It opens when your class starts it.` : 'It opens after the lesson before it.'} />
      ) : s.state === 'done' ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 14, paddingVertical: 12 }}>
          <Icon as={CheckCircle2} size={20} color={colors.good} />
          <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              Extra stop done.
            </Text>{' '}
            {s.level_check > 0 ? 'You passed its level check.' : 'You finished every part.'} The parts are still here to practise.
          </Text>
        </View>
      ) : null}

      {rows.map((r) => {
        const st = status(r.kind);
        const isLevel = r.kind === 'stop_level_check';
        const pending = start.isPending && startedKind === r.kind;
        const empty = r.n === 0;
        const pill: { tone: ChipTone; text: string } = empty
          ? { tone: 'neutral', text: r.kind === 'stop_review' ? 'Nothing to review' : 'None this time' }
          : isLevel
            ? lc?.passed
              ? { tone: 'good', text: `Passed, best ${lc.best}%` }
              : st?.status === 'in_progress'
                ? { tone: 'primary', text: 'Started' }
                : lc?.best != null
                  ? { tone: 'watch', text: `Best ${lc.best}%, not passed yet` }
                  : { tone: 'neutral', text: 'Not started' }
            : !st || st.status === 'new'
              ? { tone: 'neutral', text: 'Not started' }
              : st.status === 'in_progress'
                ? { tone: 'primary', text: `${st.final} of ${st.total} done` }
                : { tone: 'good', text: st.correct != null ? `Done, ${st.correct} of ${st.total} right` : 'Done' };
        return (
          <View key={r.kind} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 10, opacity: locked || empty ? 0.7 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: pill.tone === 'good' ? colors.goodTint : colors.surface2 }}>
                <Icon as={r.icon} size={18} color={pill.tone === 'good' ? colors.good : colors.ink2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="headline" style={{ color: colors.ink }}>
                  {r.title}
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {empty ? (r.kind === 'stop_review' ? 'Nobody in your group got this lesson’s exercises wrong, so there is nothing to review.' : 'The lesson has no unused exercises of this kind left.') : r.detail}
                </Text>
                {isLevel && lc && lc.tries > 0 && (
                  <Text variant="footnote" style={{ color: colors.ink3 }}>
                    {lc.tries === 1 ? '1 try' : `${lc.tries} tries`}
                  </Text>
                )}
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
              {!locked && <Chip tone={pill.tone} label={pill.text} />}
              {locked ? (
                <Chip icon={Lock} label="Not started yet" />
              ) : empty ? null : (
                <>
                  {st?.status === 'done' && st.attempt_id && <Button label={isLevel ? 'See the result' : 'See answers'} variant="plain" onPress={() => openAttempt(st.attempt_id!)} />}
                  {st?.status === 'in_progress' && st.attempt_id ? (
                    <Button label="Continue" onPress={() => openAttempt(st.attempt_id!)} />
                  ) : (
                    <Button label={st?.status === 'done' ? (isLevel ? 'Try again' : 'Again') : 'Start'} icon={st?.status === 'done' ? RotateCcw : undefined} variant={st?.status === 'done' ? 'secondary' : 'primary'} onPress={() => begin(r.kind)} loading={pending} disabled={start.isPending && !pending} />
                  )}
                </>
              )}
            </View>
            {startError && startedKind === r.kind && (
              <View accessibilityRole="alert" style={{ borderRadius: 10, backgroundColor: colors.watchTint, paddingHorizontal: 12, paddingVertical: 8 }}>
                <Text variant="footnote" style={{ color: colors.ink }}>
                  {startError}
                </Text>
              </View>
            )}
          </View>
        );
      })}

      <Card onPress={() => router.push({ pathname: '/foundation/lessons/[lessonId]', params: { lessonId: s.lesson_id } })} accessibilityLabel={`Read lesson ${s.lesson} again: ${plainText(s.lesson_title)}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
            <Icon as={BookOpen} size={18} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="micro" style={{ color: colors.ink3 }}>
              Lesson {s.lesson}
            </Text>
            <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
              Read the lesson again
            </Text>
          </View>
          <Icon as={ChevronRight} size={18} color={colors.ink3} />
        </View>
      </Card>
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        The review and the fresh set are checked one by one: two tries for each exercise. The new level check is marked when you hand it in; a new try has new questions.
      </Text>
    </>
  );
}
