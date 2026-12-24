import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { isFlowMoved, plainText, useFlowAction, useLessonPreview, type Flow, type FlowPlace, type LessonChange, type Snapshot } from '@/lib/api/foundation';
import { formatDate } from '@/lib/schedule';

// Setting the group's lesson (the API's spec 42.3), in a sheet over Today or
// the group's page: "Where is your group?" the first time (any lesson, from
// the server's suggestion), "Change lesson" later. A lesson is picked from
// the course's numbers; the server's dry run then says, in plain words, what
// it would do: the lessons that count as taught before the app (students owe
// nothing there), the lessons and extra stops that open again, the students
// told, and the course's expected end and lateness before and after. A
// change of 3 lessons or more after the setup needs a reason and is reviewed
// by a manager. Nothing changes until the button under the effects is
// pressed; Undo takes it back like any action.

const placeShort = (p: FlowPlace) => (p.kind === 'extra_stop' ? `extra stop ${p.extra_stop ?? ''} after lesson ${p.lesson}`.replace('  ', ' ') : `lesson ${p.lesson}`);

/** "lessons 1–6", "lessons 2, 4 and 5", "lesson 3". */
function lessonRange(nums: number[]) {
  if (nums.length === 0) return '';
  const sorted = [...nums].sort((a, b) => a - b);
  if (sorted.length === 1) return `lesson ${sorted[0]}`;
  const consecutive = sorted.every((n, i) => i === 0 || n === sorted[i - 1]! + 1);
  if (consecutive) return `lessons ${sorted[0]}–${sorted[sorted.length - 1]}`;
  return `lessons ${sorted.slice(0, -1).join(', ')} and ${sorted[sorted.length - 1]}`;
}

/** "lesson 8, lesson 9 and extra stop 1 after lesson 7". */
const listOf = (names: string[]) => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

const lateWords = (d: number | null | undefined) => (d == null ? 'not known' : d === 0 ? 'on time' : d > 0 ? `${d} ${d === 1 ? 'day' : 'days'} late` : `${-d} ${d === -1 ? 'day' : 'days'} early`);
const endWords = (s: Snapshot) => (s.expected_end ? `${formatDate(s.expected_end)}${s.beyond_schedule ? ' (past the schedule)' : ''}` : 'not known');

export function LessonSheet({ groupId, flow, setup, onClose, onDone }: { groupId: number; flow: Flow; setup: boolean; onClose: () => void; onDone: (text: string) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const lessons = flow.places.filter((p) => p.kind === 'lesson');
  // Where the group is now: the server's `at` (`setup.suggested` is only the setup's guess).
  const nowLesson = flow.at?.lesson_id ?? flow.places.find((p) => p.id === flow.current)?.lesson_id ?? lessons[0]?.id ?? null;
  const [picked, setPicked] = useState<string | null>(setup ? (flow.setup?.suggested ?? nowLesson) : nowLesson);
  const [reason, setReason] = useState('');
  const preview = useLessonPreview(groupId, picked);
  const act = useFlowAction(groupId);
  const p = preview.data;
  const lesson = lessons.find((l) => l.id === picked) ?? null;
  const reasonMissing = act.error instanceof ApiError && act.error.code === 'reason_required';
  const needsReason = !!p?.needs_reason || reasonMissing;
  const same = !!p && !p.setup && p.jump === 0 && p.lesson === p.from;

  const apply = () => {
    if (!picked || !p) return;
    act.mutate(
      { act: 'set', lesson: picked, reason: reason.trim() || undefined },
      {
        onSuccess: (r) => {
          haptics.success();
          const c = r.change ?? p;
          onDone(c.setup ? `Your group starts at lesson ${c.number}. The students were told.` : `Your group is at lesson ${c.number} now. The students were told.${c.needs_review ? ' A manager will review the change.' : ''}`);
          onClose();
        },
        onError: () => haptics.error(),
      },
    );
  };

  return (
    <ModalSheet onClose={onClose} paddingBottom={insets.bottom + 12} maxHeight="92%">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, gap: 14 }}>
        <View style={{ gap: 4 }}>
          <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
            {setup ? 'Where is your group?' : 'Change the group’s lesson'}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {setup ? 'Choose the lesson your group is on now. The lessons before it count as taught before the app: students owe nothing there.' : 'Choose the lesson your group is on. You see what changes before anything is saved, and Undo takes it back.'}
          </Text>
        </View>

        <View accessibilityRole="radiogroup" accessibilityLabel="Lessons" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {lessons.map((l) => {
            const on = l.id === picked;
            const here = l.id === nowLesson && !setup;
            return (
              <Pressable
                key={l.id}
                onPress={() => {
                  setPicked(l.id);
                  act.reset();
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${plainText(l.title)}${here ? ', where the group is now' : ''}`}
                style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 2 : here ? 2 : 1, borderStyle: here && !on ? 'dashed' : 'solid', borderColor: on ? colors.primary : here ? colors.accent : colors.line, backgroundColor: on ? colors.primary : pressed ? colors.surface2 : colors.surface })}>
                <Text variant="subhead" weight="bold" style={{ color: on ? '#ffffff' : l.state === 'done' ? colors.ink2 : colors.ink, fontVariant: ['tabular-nums'] }}>
                  {l.lesson}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {lesson && (
          <Text variant="headline" style={{ color: colors.ink }}>
            {plainText(lesson.title)}
          </Text>
        )}

        {preview.isPending && picked ? (
          <Skeleton height={140} radius={14} />
        ) : preview.isError ? (
          <Notice tone="error" message={describeError(preview.error)} />
        ) : p ? (
          <Effects p={p} flow={flow} same={same} />
        ) : null}

        {p && needsReason && !same && (
          <View style={{ gap: 8 }}>
            <TextField
              label="Why are you changing it?"
              value={reason}
              onChangeText={setReason}
              maxLength={500}
              multiline
              on="surface"
              hint="A change of 3 lessons or more needs a reason. A manager will review it."
              error={reasonMissing && !reason.trim() ? 'Write why you are changing the lesson.' : null}
            />
          </View>
        )}
        {act.error && !reasonMissing ? <Notice tone={isFlowMoved(act.error) ? 'info' : 'error'} message={isFlowMoved(act.error) ? 'The group’s course changed in the meantime. Close this and look again.' : describeError(act.error)} /> : null}

        <View style={{ gap: 8 }}>
          <Button label={lesson ? (setup ? `Start at lesson ${lesson.lesson}` : `Move to lesson ${lesson.lesson}`) : 'Choose a lesson'} onPress={apply} loading={act.isPending} disabled={!p || same || act.isPending || (needsReason && !reason.trim())} />
          <Button label="Cancel" variant="plain" onPress={onClose} />
        </View>
      </ScrollView>
    </ModalSheet>
  );
}

/** What the change does, in plain words, from the server's dry run. */
function Effects({ p, flow, same }: { p: LessonChange; flow: Flow; same: boolean }) {
  const colors = useColors();
  if (same) return <Notice tone="info" message={`Your group is already at lesson ${p.number}. Nothing would change.`} />;
  const byId = new Map(flow.places.map((x) => [x.id, x]));
  const outside = p.outside.map((id) => byId.get(id)).filter((x): x is FlowPlace => !!x);
  const outLessons = outside.filter((x) => x.kind === 'lesson').map((x) => x.lesson);
  const outStops = outside.filter((x) => x.kind === 'extra_stop').length;
  const reopened = p.reopened.map((id) => byId.get(id)).filter((x): x is FlowPlace => !!x && x.id !== p.lesson);
  const lines: string[] = [];
  if (outLessons.length || outStops)
    lines.push(`${outLessons.length ? lessonRange(outLessons).replace(/^l/, 'L') : ''}${outLessons.length && outStops ? ` and ${outStops} extra ${outStops === 1 ? 'stop' : 'stops'}` : outStops ? `${outStops} extra ${outStops === 1 ? 'stop' : 'stops'}` : ''} will count as taught before the app. Students can still read and practise ${outLessons.length + outStops === 1 ? 'it' : 'them'}, and owe nothing there.`);
  if (reopened.length) lines.push(`${listOf(reopened.map(placeShort)).replace(/^\w/, (c) => c.toUpperCase())} ${reopened.length === 1 ? 'goes' : 'go'} back to not started. Students keep the work they did.${p.extra_stops.length ? ' Extra stops keep their exercises.' : ''}`);
  lines.push(`Lesson ${p.number} becomes the lesson the group is learning.`);
  lines.push(`${p.students} ${p.students === 1 ? 'student gets' : 'students get'} a notification: “Your group is at lesson ${p.number}”.`);
  return (
    <View style={{ gap: 10, borderRadius: 14, backgroundColor: colors.surface2, padding: 14 }} accessibilityLiveRegion="polite">
      <Text variant="micro" style={{ color: colors.ink3 }}>
        {p.setup ? 'The setup will' : p.jump > 0 ? `Forward ${p.jump} ${p.jump === 1 ? 'lesson' : 'lessons'}` : p.jump < 0 ? `Back ${-p.jump} ${p.jump === -1 ? 'lesson' : 'lessons'}` : 'What changes'}
      </Text>
      {lines.map((l, i) => (
        <Text key={i} variant="footnote" style={{ color: colors.ink }}>
          {l}
        </Text>
      ))}
      <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
        <Row label="Expected end" before={endWords(p.before)} after={endWords(p.after)} />
        <Row label="Lateness" before={lateWords(p.before.late_days)} after={lateWords(p.after.late_days)} />
      </View>
      {p.needs_review && <Notice tone="warning" message="This is a big change, so a manager will review it. It applies at once." />}
      {p.setup && (
        <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
          This is the group’s setup: any lesson, no reason needed.
        </Text>
      )}
    </View>
  );
}

function Row({ label, before, after }: { label: string; before: string; after: string }) {
  const colors = useColors();
  const changed = before !== after;
  return (
    <View accessible accessibilityLabel={`${label}: ${before}${changed ? `, then ${after}` : ', no change'}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
      <Text variant="footnote" style={{ color: colors.ink2, width: 96 }}>
        {label}
      </Text>
      <Text variant="footnote" style={{ color: changed ? colors.ink2 : colors.ink, textDecorationLine: changed ? 'line-through' : 'none' }}>
        {before}
      </Text>
      {changed && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon as={ArrowRight} size={13} color={colors.ink2} />
          <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
            {after}
          </Text>
        </View>
      )}
    </View>
  );
}
