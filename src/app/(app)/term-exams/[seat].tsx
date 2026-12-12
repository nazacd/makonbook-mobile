import { Stack, useLocalSearchParams } from 'expo-router';
import { Clock, DoorOpen, MessageSquareText, Users, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { ErrorState, Skeleton } from '@/components/States';
import { MarkGrid, roomText, sittingTitle, sittingWhen, StateChip } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { SUBJECT_LABEL, useAskRecheck, useMyExam, type StudentExam } from '@/lib/api/termExams';
import { useNow } from '@/lib/clock';
import { formatDate, relativeDay, schoolClock, schoolDate } from '@/lib/schedule';

// One paper of a student's (the API's spec 35.5; the web's
// /term-exams/:seat). Before the results, where it stands; once published,
// the right answers out of the paper's questions, each question right, wrong
// or skipped, and a re-check to ask for once, within the days the API allows
// (it says until when).

const REASON_MAX = 1000;

export default function TermExamScreen() {
  const colors = useColors();
  const { seat } = useLocalSearchParams<{ seat: string }>();
  const id = Number(seat);
  const q = useMyExam(Number.isFinite(id) ? id : 0);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <Stack.Screen options={{ title: q.data ? SUBJECT_LABEL[q.data.subject] : 'Exam' }} />
      {q.isPending ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={60} radius={12} />
          <Skeleton height={220} radius={16} />
        </View>
      ) : q.isError && !q.data ? (
        <ErrorState title="Couldn’t load this exam" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <Paper e={q.data!} />
      )}
    </ScrollView>
  );
}

function Paper({ e }: { e: StudentExam }) {
  const colors = useColors();
  return (
    <>
      <View style={{ gap: 4 }}>
        <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
          {sittingTitle(e)}
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {e.exam.title}
        </Text>
        <View style={{ alignSelf: 'flex-start', marginTop: 4 }}>
          <StateChip e={e} />
        </View>
        <View style={{ gap: 5, marginTop: 8 }}>
          <Fact icon={Clock} text={sittingWhen(e.starts_at, e.ends_at)} />
          {!!e.room && <Fact icon={DoorOpen} text={roomText(e.room)} />}
          <Fact icon={Users} text={e.group_name} />
        </View>
      </View>

      {e.state === 'published' && e.result ? (
        <>
          <Card>
            <Text variant="caption" weight="bold" style={{ color: colors.accent }}>
              YOUR RESULT
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', columnGap: 24, rowGap: 6, marginTop: 6 }} accessible accessibilityLabel={`${e.result.correct} of ${e.result.total} right, ${e.result.percent} percent`}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 56, lineHeight: 60, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {e.result.correct}
                </Text>
                <Text variant="headline" style={{ color: colors.ink2 }}>
                  of {e.result.total} right
                </Text>
              </View>
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 28, lineHeight: 34, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {e.result.percent}%
              </Text>
            </View>
            <View style={{ marginTop: 12 }}>
              <ProgressBar value={e.result.percent / 100} fill={e.result.percent >= 80 ? 'fillGood' : e.result.percent >= 60 ? 'primary' : 'fillWatch'} accessibilityLabel={`${e.result.percent} percent`} />
            </View>
            <Text variant="footnote" style={{ color: colors.ink2, marginTop: 12 }}>
              {e.result.sat > 0 ? `On the SAT’s scale this would be about ${e.result.sat} for ${SUBJECT_LABEL[e.subject]}, as a guide. ` : ''}
              It is your {e.exam.kind === 'final' ? 'final' : 'mid-term'} grade for the group, with your other grades under Rating.
            </Text>
          </Card>
          {e.marks.length > 0 && (
            <Card>
              <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink, marginBottom: 12 }}>
                Question by question
              </Text>
              <MarkGrid marks={e.marks} />
            </Card>
          )}
          <Recheck e={e} />
        </>
      ) : (
        <Card>
          <Text variant="body" style={{ color: colors.ink }}>
            {stateText(e)}
          </Text>
        </Card>
      )}
    </>
  );
}

function Fact({ icon, text }: { icon: LucideIcon; text: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon as={icon} size={15} color={colors.ink3} />
      <Text variant="footnote" style={{ color: colors.ink2, flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}

function stateText(e: StudentExam): string {
  switch (e.state) {
    case 'upcoming':
      return `This exam is on ${sittingWhen(e.starts_at, e.ends_at)}${e.room ? `, in ${roomText(e.room).replace(/^Room/, 'room')}` : ''}.`;
    case 'in_progress':
      return 'This exam is on now.';
    case 'waiting':
      return 'Your teachers are checking the papers. Your result comes here, and you’re told, once the office publishes the results.';
    case 'absent':
      return 'You were marked absent, so this paper has no result and your term grade is left as it was. Ask the office about a retake.';
    case 'late':
      return 'You were marked late, so this paper has no result and your term grade is left as it was. Ask the office about a retake.';
    case 'annulled':
      return `This paper was annulled${e.reason ? `: ${e.reason}` : ''}. It has no result.`;
    default:
      return 'The result isn’t here yet.';
  }
}

const day = (iso: string) => formatDate(schoolDate(Date.parse(iso)));

/** A quoted line: what the student wrote, what the teacher answered. */
function Quote({ text, answer = false }: { text: string; answer?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ borderLeftWidth: 4, borderLeftColor: answer ? colors.primary : colors.lineStrong, backgroundColor: colors.surface2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
      <Text variant="subhead" style={{ color: colors.ink }}>
        {text}
      </Text>
    </View>
  );
}

function Recheck({ e }: { e: StudentExam }) {
  const colors = useColors();
  const now = useNow();
  const ask = useAskRecheck(e.seat_id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const a = e.appeal;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <Icon as={MessageSquareText} size={17} color={colors.ink3} />
        <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
          Re-check
        </Text>
      </View>
      {a ? (
        <View style={{ gap: 10 }}>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            You asked {relativeDay(Date.parse(a.created_at), now)}:
          </Text>
          <Quote text={a.reason} />
          {a.status === 'open' ? (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              Your teacher hasn’t answered yet. You’re told when they do.
            </Text>
          ) : (
            <>
              <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                {a.status === 'accepted' ? 'Your paper was corrected.' : 'Your result stays as it is.'}
              </Text>
              {!!a.response && <Quote text={a.response} answer />}
              {!!a.resolved_at && (
                <Text variant="footnote" style={{ color: colors.ink3 }}>
                  Answered {relativeDay(Date.parse(a.resolved_at), now)}
                </Text>
              )}
            </>
          )}
        </View>
      ) : e.can_appeal ? (
        !open ? (
          <View style={{ gap: 12 }}>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              Think a question was marked wrongly? Ask your teacher to look at your paper again, once, until {e.appeal_until ? `${day(e.appeal_until)}, ${schoolClock(Date.parse(e.appeal_until))}` : 'the time is up'}.
            </Text>
            <Button label="Ask for a re-check" variant="tonal" onPress={() => setOpen(true)} />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              Which questions, and why? Your teacher reads this with your paper. You can ask only once.
            </Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={REASON_MAX}
              placeholder="Question 14: I wrote C on the sheet, not B."
              placeholderTextColor={colors.ink3}
              accessibilityLabel="Which questions, and why"
              textAlignVertical="top"
              style={{ minHeight: 110, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink, fontFamily: fonts.medium, fontSize: 16, lineHeight: 22 }}
            />
            {ask.isError && <Notice tone="error" message={describeError(ask.error)} />}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Cancel" variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
              <Button label="Send" onPress={() => ask.mutate(reason.trim())} disabled={!reason.trim()} loading={ask.isPending} style={{ flex: 1 }} />
            </View>
          </View>
        )
      ) : (
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {e.appeal_until ? `Re-checks could be asked for until ${day(e.appeal_until)}.` : 'No re-check for this paper.'}
        </Text>
      )}
    </Card>
  );
}
