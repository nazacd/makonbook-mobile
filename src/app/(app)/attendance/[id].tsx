import { Stack, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { Check, CircleDashed, Clock, Lock, Pencil, X, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { FullScreenQR } from '@/components/FullScreenQR';
import { Icon } from '@/components/Icon';
import { MarkSheet } from '@/components/MarkSheet';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { RotatingQR } from '@/components/RotatingQR';
import { Stat } from '@/components/Stat';
import { MARK_LABEL } from '@/components/StateChip';
import { ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { confirm } from '@/lib/confirm';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { useAttendanceSession, useFinishSession, useSetMark, type FetchedSession } from '@/lib/api/attendance';
import { describeError } from '@/lib/api/errors';
import type { AttendanceMark, MarkState } from '@/lib/api/types';
import { useNow } from '@/lib/clock';
import { normalCase, parseClassName } from '@/lib/groups';
import { formatDate, schoolClock, schoolDate } from '@/lib/schedule';

// Order is information. While open: who hasn't checked in first, then the
// latest arrivals. Once finished: absent, late, then present.
const OPEN_ORDER: Record<MarkState, number> = { pending: 0, late: 1, present: 1, absent: 2 };
const DONE_ORDER: Record<MarkState, number> = { absent: 0, late: 1, present: 2, pending: 3 };

function ordered(marks: AttendanceMark[], open: boolean): AttendanceMark[] {
  const rank = open ? OPEN_ORDER : DONE_ORDER;
  return [...marks].sort((a, b) => {
    const r = rank[a.state] - rank[b.state];
    if (r !== 0 || !open) return r;
    return Date.parse(b.scanned_at ?? '') - Date.parse(a.scanned_at ?? '') || 0;
  });
}

// The teacher's attendance screen: while open, the live count, the rotating
// QR and the class; once finished, the totals, correctable for 24 hours after
// the lesson.
export default function AttendanceScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useAttendanceSession(id);
  const finish = useFinishSession(id);
  const setMark = useSetMark(id);
  const now = useNow();
  const [editing, setEditing] = useState<AttendanceMark | null>(null);
  const [markError, setMarkError] = useState<string | null>(null);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [fullScreen, setFullScreen] = useState(false);

  const s = session.data;
  const title = s ? parseClassName(s.group_name).title : 'Attendance';

  if (!s) {
    return (
      <View className="flex-1 bg-brand px-5 pt-4">
        <Stack.Screen options={{ title }} />
        {session.isError ? (
          <ErrorState title="Couldn’t load attendance" message={describeError(session.error)} onRetry={() => session.refetch()} retrying={session.isFetching} />
        ) : (
          <View className="gap-4">
            <Skeleton width={140} height={44} />
            <View className="items-center">
              <Skeleton width={260} height={260} radius={20} />
            </View>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={22} />
            ))}
          </View>
        )}
      </View>
    );
  }

  const open = s.status === 'open';
  const editable = now < Date.parse(s.editable_until);
  // Late counts as attended, here and everywhere in the app.
  const attended = s.counts.present + s.counts.late;
  const clockOffsetMs = s.qr ? Date.parse(s.qr.server_time) - s.receivedAt : 0;

  function confirmFinish(session: FetchedSession) {
    const pending = session.counts.pending;
    const absent = pending + session.counts.absent;
    // How many parents hear of an absence (with nobody here, only of those marked absent by hand); an API from before the messages doesn't say.
    const tell = session.parents_to_tell as number | undefined;
    const when = Date.now() < Date.parse(session.ends_at) ? '10 minutes after the lesson ends' : 'in 10 minutes';
    const messages =
      tell == null || absent === 0 ? '' : tell > 0 ? `The parents of ${tell} ${tell === 1 ? 'student' : 'students'} will be told about the absence, ${when}. ` : session.counts.present + session.counts.late === 0 ? 'Nobody is marked as here, so no messages will go out to parents. ' : 'No messages will go out to parents. ';
    confirm({
      title: 'Finish attendance?',
      message: (pending > 0 ? `${pending} student${pending === 1 ? ' who hasn’t' : 's who haven’t'} checked in will be marked absent. ` : '') + messages + 'You can still correct marks for 24 hours.',
      confirm: 'Finish',
      cancel: 'Keep open',
      onConfirm: () => {
        setFinishError(null);
        finish.mutate(undefined, {
          onSuccess: () => haptics.success(),
          onError: (e) => {
            haptics.error();
            setFinishError(describeError(e));
          },
        });
      },
    });
  }

  return (
    <View className="flex-1 bg-brand">
      <Stack.Screen options={{ title }} />
      {open && <KeepAwake />}
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 20 }}>
        {open && s.qr ? (
          <>
            <Card tint="primary">
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
                <View accessible accessibilityLabel={`${attended} of ${s.counts.total} checked in`} accessibilityLiveRegion="polite">
                  <Text variant="micro" style={{ color: colors.accent }}>
                    Checked in
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                    <Text style={{ fontFamily: fonts.extraBold, fontSize: 44, lineHeight: 50, letterSpacing: -1.3, color: colors.ink, fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
                      {attended}
                    </Text>
                    <Text style={{ fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, color: colors.ink3, fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
                      / {s.counts.total}
                    </Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6, paddingBottom: 8 }}>
                  {s.counts.late > 0 && <Chip tone="watch" icon={Clock} label={`${s.counts.late} late`} />}
                  <Text variant="footnote" style={{ color: colors.ink2 }}>
                    Late after {schoolClock(Date.parse(s.late_after))}
                  </Text>
                </View>
              </View>
              <View style={{ marginTop: 10 }}>
                <ProgressBar value={s.counts.total ? attended / s.counts.total : 0} accessibilityLabel="Checked in" />
              </View>
            </Card>
            <RotatingQR sessionId={s.id} secret={s.qr.secret} clockOffsetMs={clockOffsetMs} onPress={() => setFullScreen(true)} />
          </>
        ) : (
          <Card tint="primary">
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {formatDate(s.date)} · {schoolClock(Date.parse(s.starts_at))}–{schoolClock(Date.parse(s.ends_at))}
            </Text>
            <View style={{ flexDirection: 'row', gap: 28, marginTop: 12 }}>
              <Stat value={attended} label={`of ${s.counts.total} attended`} size={32} />
              <Stat value={s.counts.late} label="late" size={32} color={s.counts.late > 0 ? colors.watch : undefined} />
              <Stat value={s.counts.absent} label="absent" size={32} color={s.counts.absent > 0 ? colors.bad : undefined} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
              <Icon as={editable ? Pencil : Lock} size={15} color={colors.ink3} />
              <Text variant="footnote" style={{ flex: 1, color: colors.ink3 }}>
                {editable ? `Tap a student to correct their mark, until ${formatDate(schoolDate(Date.parse(s.editable_until)))} ${schoolClock(Date.parse(s.editable_until))}` : 'Final: marks can no longer be changed here.'}
              </Text>
            </View>
          </Card>
        )}

        <View style={{ gap: 8 }}>
          <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink2, paddingHorizontal: 4 }}>
            Class
          </Text>
          {s.marks.length === 0 ? (
            <Text variant="subhead" style={{ color: colors.ink2, paddingHorizontal: 4 }}>
              No students on this lesson’s list.
            </Text>
          ) : (
            <Card padding={0}>
              {ordered(s.marks, open).map((m, i) => (
                <StudentRow
                  key={m.client_id}
                  mark={m}
                  open={open}
                  first={i === 0}
                  // A mark the office corrected stays theirs.
                  onPress={editable && m.source !== 'admin' ? () => setEditing(m) : undefined}
                />
              ))}
            </Card>
          )}
        </View>
      </ScrollView>

      {open && (
        <View className="gap-3 px-5 pt-3" style={{ paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line }}>
          {finishError && <Notice tone="error" title="Couldn’t finish" message={finishError} />}
          <Button label="Finish attendance" onPress={() => confirmFinish(s)} loading={finish.isPending} />
        </View>
      )}

      {s.qr && (
        <FullScreenQR visible={fullScreen && open} onClose={() => setFullScreen(false)} sessionId={s.id} secret={s.qr.secret} clockOffsetMs={clockOffsetMs} />
      )}

      <MarkSheet
        mark={editing}
        busy={setMark.isPending}
        error={markError}
        onClose={() => {
          setEditing(null);
          setMarkError(null);
        }}
        onChoose={(state) =>
          editing &&
          setMark.mutate(
            { clientId: editing.client_id, state },
            {
              onSuccess: () => {
                haptics.selection();
                setMarkError(null);
                setEditing(null);
              },
              onError: (e) => {
                haptics.error();
                setMarkError(describeError(e));
              },
            },
          )
        }
      />
    </View>
  );
}

// Keeps the screen on while the QR is showing.
function KeepAwake() {
  useKeepAwake();
  return null;
}

// While open every state is shown (grey "Not yet" for who's missing); once
// finished, present is silent and only Late and Absent are marked.
const SHOWN: Record<MarkState, { icon?: LucideIcon; tone: ChipTone }> = {
  pending: { icon: CircleDashed, tone: 'neutral' },
  present: { icon: Check, tone: 'good' },
  late: { icon: Clock, tone: 'watch' },
  absent: { icon: X, tone: 'bad' },
};

function StudentRow({ mark, open, first, onPress }: { mark: AttendanceMark; open: boolean; first: boolean; onPress?: () => void }) {
  const colors = useColors();
  const detail =
    mark.source === 'scan' && mark.scanned_at
      ? `Scanned ${schoolClock(Date.parse(mark.scanned_at))}`
      : mark.source === 'teacher'
        ? 'Marked by you'
        : mark.source === 'admin'
          ? 'Corrected by the office'
          : null;
  const shown = SHOWN[mark.state];
  const showState = open || mark.state !== 'present';
  const body = (
    <View style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.lineSoft }}>
      <Avatar kind="student" firstName={mark.first_name} lastName={mark.last_name} id={mark.client_id} size={36} />
      <View style={{ flex: 1 }}>
        <Text variant="body" style={{ color: colors.ink }} numberOfLines={1}>
          {normalCase(`${mark.first_name} ${mark.last_name}`)}
        </Text>
        {detail && (
          <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
            {detail}
          </Text>
        )}
      </View>
      {showState && (
        // (A chip keeps to the start of its own box; the box is what the row centres.)
        <View>
          <Chip label={MARK_LABEL[mark.state]} tone={shown.tone} icon={shown.icon} />
        </View>
      )}
    </View>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`${normalCase(`${mark.first_name} ${mark.last_name}`)}, ${MARK_LABEL[mark.state]}`}>
        {body}
      </View>
    );
  }
  return (
    <Tappable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${normalCase(`${mark.first_name} ${mark.last_name}`)}, ${MARK_LABEL[mark.state]}`} accessibilityHint="Change this mark">
      {body}
    </Tappable>
  );
}
