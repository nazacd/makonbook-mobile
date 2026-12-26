import { CalendarClock, MessageSquareText } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { SlotPicker } from '@/components/bookings/SlotPicker';
import { problemWords, refusalWords } from '@/components/bookings/words';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { TaskSheet } from '@/components/rating/teacher/TaskSheet';
import { ErrorState, Skeleton } from '@/components/States';
import { schoolWhen } from '@/components/support/parts';
import { sittingWhen } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { refusedWith, useMoveOptions, useMoveSession } from '@/lib/api/bookings';
import { describeError } from '@/lib/api/errors';
import type { SupportSession } from '@/lib/api/support';
import { clashes, doubts, ranked } from '@/lib/bookings/slots';
import type { Slot } from '@/lib/bookings/types';

import { ReasonSheet } from './sheets';

// What teachers booked, in the support teacher's planner: who booked it and
// their note, a session something happened to, and moving one in one step.

/** The bookings in a session; undefined with an API that has none of it. */
export const bookingsOf = (s: SupportSession): SupportSession['bookings'] | undefined => s.bookings;
export const problemOf = (s: SupportSession) => (s.status === 'scheduled' ? (bookingsOf(s)?.find((b) => b.problem)?.problem ?? null) : null);

/** "Booked by Sarvar Karimov", with their note, which only the support teacher reads. */
export function BookedBy({ s }: { s: SupportSession }) {
  const colors = useColors();
  return (
    <>
      {(bookingsOf(s) ?? []).map((b) => (
        <View key={b.id} style={{ borderRadius: 12, backgroundColor: colors.accentTint, paddingHorizontal: 12, paddingVertical: 10, gap: 4, marginTop: 10 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
            Booked by {b.teacher.name}
          </Text>
          {!!b.note && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ marginTop: 2 }}>
                <Icon as={MessageSquareText} size={15} color={colors.accent} />
              </View>
              <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
                {b.note}
              </Text>
            </View>
          )}
        </View>
      ))}
    </>
  );
}

/** The sessions something happened to, before everything else in the planner. They still stand until they are moved or cancelled. */
export function NeedNewTime({ sessions }: { sessions: SupportSession[] }) {
  const colors = useColors();
  const list = sessions.filter((s) => problemOf(s));
  if (list.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
        {list.length === 1 ? 'This lesson needs a new time' : 'These lessons need a new time'}
      </Text>
      {list.map((s) => (
        <ProblemCard key={s.id} s={s} />
      ))}
    </View>
  );
}

function ProblemCard({ s }: { s: SupportSession }) {
  const colors = useColors();
  const [moving, setMoving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  return (
    <Card>
      <Text variant="headline" style={{ color: colors.ink }}>
        {s.topic.name}
      </Text>
      <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
        {sittingWhen(s.starts_at, s.ends_at)}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 12, paddingVertical: 10, marginTop: 10 }}>
        <View style={{ marginTop: 2 }}>
          <Icon as={CalendarClock} size={15} color={colors.watch} />
        </View>
        <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
          {problemWords(problemOf(s)!)}
        </Text>
      </View>
      <BookedBy s={s} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label="Move" onPress={() => setMoving(true)} />
        </View>
        <Button label="Cancel" variant="destructive" onPress={() => setCancelling(true)} />
      </View>
      {moving && <MoveSheet s={s} onClose={() => setMoving(false)} />}
      {cancelling && <ReasonSheet title="Cancel this lesson?" subtitle={cancelWords(s)} action="Cancel the lesson" id={s.id} kind="session" needed onClose={() => setCancelling(false)} />}
    </Card>
  );
}

/** Who is told when a session is cancelled: a teacher who booked it chooses another time for their students. */
export function cancelWords(s: SupportSession): string {
  const by = (bookingsOf(s) ?? []).map((b) => b.teacher.name);
  const booked = s.students.filter((x) => x.status !== 'cancelled').length;
  return `${s.topic.name}, ${sittingWhen(s.starts_at, s.ends_at)}. ${by.length > 0 ? `${by.join(' and ')} and the students are told. ${by.length === 1 ? by[0]!.split(' ')[0] : 'They'} can choose another time.` : booked ? 'Its students are told and wait for a new time.' : ''}`;
}

/** A new time for a session and everybody in it: the best one is chosen already. */
export function MoveSheet({ s, onClose }: { s: SupportSession; onClose: () => void }) {
  const colors = useColors();
  const q = useMoveOptions(s.id);
  const move = useMoveSession();
  const [pick, setPick] = useState<Slot | null>(null);
  const o = q.data;
  const ids = (o?.students ?? []).map((x) => x.id);
  const slot = pick ?? (o ? (ranked(o.slots, ids)[0] ?? null) : null);
  const bad = slot && o ? clashes(slot, ids, o.students) : [];
  const nearest = refusedWith(move.error).nearest ?? [];
  const go = () =>
    slot &&
    move.mutate(
      { id: s.id, starts_at: slot.starts_at },
      {
        onSuccess: () => {
          haptics.success();
          onClose();
        },
        onError: () => {
          haptics.error();
          void q.refetch();
        },
      },
    );
  return (
    <TaskSheet
      title={`Move: ${s.topic.name}`}
      subtitle={`Now ${sittingWhen(s.starts_at, s.ends_at)}. Everybody in it is told.`}
      onClose={onClose}
      footer={
        <>
          <Button label="Back" variant="plain" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Button label={slot ? `Move to ${schoolWhen(slot.starts_at)}` : 'Move'} onPress={go} loading={move.isPending} disabled={!slot || bad.length > 0} />
          </View>
        </>
      }>
      {move.isError && (
        <View style={{ gap: 8 }}>
          <Notice tone="warning" message={refusalWords(move.error)} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {nearest.map((n) => (
              <Chip
                key={n.starts_at}
                label={schoolWhen(n.starts_at)}
                onPress={() => {
                  setPick(n);
                  move.reset();
                }}
              />
            ))}
          </View>
        </View>
      )}
      {!o ? (
        q.isError ? (
          <ErrorState title="Couldn’t load your free times" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : (
          <Skeleton height={140} radius={16} />
        )
      ) : o.slots.length === 0 ? (
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          You have no free time in the next two weeks. Add hours under “Your card”, or cancel the lesson.
        </Text>
      ) : (
        <SlotPicker slots={o.slots} ids={ids} value={slot} onChange={setPick} />
      )}
      {[...bad, ...(slot && o ? doubts(slot, ids, o.students) : [])].map((c) => (
        <Text key={c.student.id} variant="footnote" style={{ color: colors.ink2 }}>
          {c.text}
        </Text>
      ))}
    </TaskSheet>
  );
}
