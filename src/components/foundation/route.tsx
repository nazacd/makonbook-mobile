import { router } from 'expo-router';
import { CalendarClock, ClipboardCheck, Lock as LockIcon, Trophy } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useStartAttempt, type CheckProgress, type FoundationMap, type FoundationTest, type FoundationUnit } from '@/lib/api/foundation';
import { dueLong } from '@/lib/assignments/format';
import { notify } from '@/lib/confirm';
import type { NodeState } from '@/lib/roadmap/journey';

// What the Foundation course's map (foundation/index) and a stop's page
// (foundation/stops/[unitId]) share (the web's screens/foundation/route.tsx):
// a stop's state, why a lesson is locked, and a checkpoint's or month test's
// row with Start.

export type Lock = 'enrolled_only' | 'previous_lesson';

/** A stop is done when every lesson is, open while any lesson opens, else locked. */
export function unitState(u: FoundationUnit): NodeState {
  if (u.lessons.length > 0 && u.lessons.every((l) => l.state === 'done')) return 'done';
  return u.lessons.some((l) => l.state !== 'locked') ? 'open' : 'locked';
}

/** A locked stop's reason: `enrolled_only` when a free account can't open any of it. */
export function unitLock(u: FoundationUnit): Lock | null {
  if (unitState(u) !== 'locked') return null;
  return u.lessons.every((l) => l.lock === 'enrolled_only') ? 'enrolled_only' : 'previous_lesson';
}

/** The month tests that come after this stop's lessons. */
export function testsAfter(course: FoundationMap, u: FoundationUnit): FoundationTest[] {
  return course.tests.filter((t) => u.lessons.some((l) => l.id === t.after_lesson));
}

/** The free account's limit, in the web's words. */
export const FREE_LIMIT = 'Free accounts read the first lessons of the course. Enrol at SATMAKON to open every lesson, with practice, level checks and tests.';
/** A lesson waiting for the one before (or for the class). */
export const WAIT_FOR_CLASS = 'Finish the lesson before, or wait for your class to reach it.';

/** Why a lesson can't be opened: the free account's limit, or the lesson before. */
export function showLock(lock: Lock) {
  if (lock === 'enrolled_only') notify({ title: 'This lesson is locked', message: FREE_LIMIT });
  else notify({ title: 'Not open yet', message: WAIT_FOR_CLASS });
}

/** Where a checkpoint or a month test stands, as a node on the map draws it. */
export function checkState(progress: CheckProgress | null | undefined): NodeState {
  if (progress == null) return 'open'; // a teacher: no progress, everything open
  if (progress.passed) return 'done';
  return progress.open ? 'open' : 'locked';
}

/** A checkpoint's line under its title. */
export const checkpointDetail = (u: FoundationUnit) => `${u.checkpoint.questions} questions, ${u.checkpoint.time_limit_minutes} minutes, ${u.checkpoint.pass_percent}% to pass`;

/** A month test's line under its title. */
export const testDetail = (t: FoundationTest) => `${t.questions} questions${t.time_limit_minutes ? `, ${t.time_limit_minutes} minutes` : ''}, ${t.pass_percent}% to pass. Practice only.`;

/** An attempt's screen. */
export function openAttempt(id: string, replace = false) {
  if (replace) router.replace({ pathname: '/foundation/attempts/[id]', params: { id } });
  else router.push({ pathname: '/foundation/attempts/[id]', params: { id } });
}

/**
 * A stop's checkpoint or a month test: timed, practice only. It opens with
 * the lesson it follows; then Start (or Continue an open one), with the best
 * score so far.
 */
export function TestRow({ kind, place, title, detail, progress, after, onLeave }: { kind: 'checkpoint' | 'month_test'; place: string; title: string; detail: string; progress: CheckProgress | null | undefined; after: number | undefined; /** Called before the test opens (a sheet it sits in closes). */ onLeave?: () => void }) {
  const colors = useColors();
  const start = useStartAttempt();
  const open = !!progress?.open;
  const checkpoint = kind === 'checkpoint';
  const lit = open || progress == null;
  const enter = (id: string) => {
    onLeave?.();
    openAttempt(id);
  };
  const go = () => (progress?.attempt_id ? enter(progress.attempt_id) : start.mutate({ kind, place }, { onSuccess: (a) => enter(a.id) }));
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderStyle: lit ? 'solid' : 'dashed', borderColor: lit ? colors.line : colors.lineStrong, backgroundColor: colors.surface, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: checkpoint ? 36 : 40, height: checkpoint ? 36 : 40, borderRadius: checkpoint ? 18 : 12, alignItems: 'center', justifyContent: 'center', backgroundColor: lit ? (checkpoint ? colors.accentTint : colors.watchTint) : colors.surface2 }}>
          <Icon as={checkpoint ? ClipboardCheck : Trophy} size={checkpoint ? 17 : 19} color={lit ? (checkpoint ? colors.accent : colors.watch) : colors.ink2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {title}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {detail}
          </Text>
          {progress?.due_at && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <Icon as={CalendarClock} size={12} color={colors.ink2} />
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                Due {dueLong(progress.due_at)}
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
        {progress?.best != null && <Chip tone={progress.passed ? 'good' : 'watch'} label={`Best ${progress.best}%`} />}
        {progress == null ? (
          <Chip label="Practice only" />
        ) : open ? (
          <Button label={progress.attempt_id ? 'Continue' : progress.tries > 0 ? 'Try again' : 'Start'} onPress={go} loading={start.isPending} />
        ) : (
          <Chip icon={LockIcon} label={after ? `Opens with lesson ${after}` : 'Locked'} />
        )}
      </View>
      {start.error ? (
        <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad }}>
          {describeError(start.error)}
        </Text>
      ) : null}
    </View>
  );
}
