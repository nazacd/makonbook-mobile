import { router } from 'expo-router';
import { CalendarClock, ChevronRight, DoorOpen, LifeBuoy, MessageSquareText, Users, Video, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { Icon } from '@/components/Icon';
import { TaskSheet } from '@/components/rating/teacher/TaskSheet';
import { NoteInput } from '@/components/support/parts';
import { DateLeaf, roomText, sittingWhen, untilText } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useCancelBooking } from '@/lib/api/bookings';
import { describeError } from '@/lib/api/errors';
import { firstNames } from '@/lib/bookings/slots';
import type { Booking } from '@/lib/bookings/types';

import { cancelledBy, problemWords } from './words';

const CAME: Record<Booking['students'][number]['status'], { text: string; tone: ChipTone } | null> = { booked: null, done: { text: 'Came', tone: 'good' }, missed: { text: 'Didn’t come', tone: 'bad' }, cancelled: { text: 'Can’t come', tone: 'neutral' } };

/** One booking of the teacher's: in the list a press opens it; `whole` (its own page) shows everything about it. */
export function BookingCard({ b, now, whole = false }: { b: Booking; now: number; whole?: boolean }) {
  const colors = useColors();
  const [cancelling, setCancelling] = useState(false);
  const on = b.status === 'booked' && now >= Date.parse(b.starts_at);
  const change = () => router.push({ pathname: '/support-bookings/new', params: { booking: b.id } });
  const open = () => router.push({ pathname: '/support-bookings/[id]', params: { id: b.id } });
  const coming = b.students.filter((s) => s.status !== 'cancelled');
  const look = (b.status === 'booked' && b.problem != null) || (b.status === 'cancelled' && b.can_change);
  const state = b.status === 'cancelled' ? <Chip label="Cancelled" /> : b.status === 'held' ? <Chip label="Held" tone="good" /> : on ? <Chip label="On now" tone="primary" /> : <Chip label={untilText(b.starts_at, now)} tone="info" />;
  return (
    <Card padding={14} onPress={whole ? undefined : open} accessibilityLabel={`${b.topic.name}, ${sittingWhen(b.starts_at, b.ends_at)}, ${firstNames(coming.length ? coming : b.students)}`}>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <DateLeaf iso={b.starts_at} muted={b.status !== 'booked'} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="headline" numberOfLines={whole ? undefined : 1} style={{ color: colors.ink }}>
              {b.topic.name}
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {sittingWhen(b.starts_at, b.ends_at)}
            </Text>
            {!whole && (
              <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2 }}>
                {b.status === 'held' ? cameLine(b) : firstNames(coming.length ? coming : b.students)}
              </Text>
            )}
            <View style={{ alignSelf: 'flex-start', marginTop: 6 }}>{state}</View>
          </View>
          {!whole && (
            <View style={{ justifyContent: 'center' }}>
              <Icon as={ChevronRight} size={18} color={colors.ink3} />
            </View>
          )}
        </View>

        {b.status === 'booked' && b.problem && <Line icon={CalendarClock} tint text={problemWords(b.problem)} />}
        {b.status === 'cancelled' && <Line icon={CalendarClock} text={`Cancelled ${cancelledBy(b.cancelled_by, b)}${b.cancel_reason ? `: ${b.cancel_reason}` : '.'}`} />}

        {whole && (
          <View style={{ gap: 8 }}>
            <Line icon={LifeBuoy} text={`With ${b.support_teacher.name}`} />
            {!!b.room && <Line icon={DoorOpen} text={roomText(b.room)} />}
            {!!b.meeting_link && (
              <Pressable onPress={() => void Linking.openURL(b.meeting_link)} accessibilityRole="link" style={{ minHeight: 32, justifyContent: 'center' }}>
                <Line icon={Video} text="Online: open the link" />
              </Pressable>
            )}
            {b.others > 0 && <Line icon={Users} text={`${b.others === 1 ? '1 more student' : `${b.others} more students`} in the same lesson`} />}
            {b.only_mine && b.status === 'booked' && <Line icon={Users} text="Only your students: nobody else can join" />}
            {!!b.note && <Line icon={MessageSquareText} text={`Your note for ${b.support_teacher.name.split(' ')[0]}: ${b.note}`} />}
            {!!b.session_note && <Line icon={MessageSquareText} text={`For the students: ${b.session_note}`} />}
          </View>
        )}
        {whole && (
          <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line }}>
            {b.students.map((s, i) => {
              const came = CAME[s.status];
              return (
                <View key={s.id} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="subhead" weight="bold" style={{ color: s.status === 'cancelled' ? colors.ink3 : colors.ink }}>
                      {s.name}
                    </Text>
                    {s.status === 'cancelled' && b.status !== 'cancelled' && !!s.cancel_reason && (
                      <Text variant="footnote" style={{ color: colors.ink2 }}>
                        {s.cancel_reason}
                      </Text>
                    )}
                  </View>
                  {came && b.status !== 'cancelled' && <Chip label={s.status === 'cancelled' && s.cancelled_by !== 'student' ? 'Taken out' : s.status === 'cancelled' && b.status === 'held' ? 'Couldn’t come' : came.text} tone={came.tone} />}
                </View>
              );
            })}
          </View>
        )}

        {(whole || look) && (b.can_change || b.can_cancel) && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {b.can_change && (
              <View style={{ flex: 1 }}>
                <Button label={b.status === 'cancelled' || b.problem ? 'Choose a new time' : 'Change'} variant={look ? 'primary' : 'secondary'} onPress={change} />
              </View>
            )}
            {b.can_cancel && b.status === 'booked' && <Button label="Cancel" variant="destructive" onPress={() => setCancelling(true)} />}
          </View>
        )}
      </View>
      {cancelling && <CancelSheet b={b} onClose={() => setCancelling(false)} />}
    </Card>
  );
}

function cameLine(b: Booking): string {
  const came = b.students.filter((s) => s.status === 'done');
  const not = b.students.filter((s) => s.status === 'missed');
  return [came.length > 0 && `${firstNames(came)} came`, not.length > 0 && `${firstNames(not)} didn’t come`].filter(Boolean).join(' · ') || firstNames(b.students);
}

function Line({ icon, text, tint = false }: { icon: LucideIcon; text: ReactNode; /** Needs the teacher. */ tint?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 8, ...(tint ? { borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 12, paddingVertical: 10 } : {}) }}>
      <View style={{ marginTop: 2 }}>
        <Icon as={icon} size={15} color={tint ? colors.watch : colors.ink3} />
      </View>
      <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
        {text}
      </Text>
    </View>
  );
}

function CancelSheet({ b, onClose }: { b: Booking; onClose: () => void }) {
  const colors = useColors();
  const cancel = useCancelBooking();
  const [reason, setReason] = useState('');
  return (
    <TaskSheet
      title="Cancel this booking?"
      subtitle={`${b.topic.name}, ${sittingWhen(b.starts_at, b.ends_at)}. ${firstNames(b.students.filter((s) => s.status === 'booked'))} and ${b.support_teacher.name.split(' ')[0]} are told, with your reason.`}
      onClose={onClose}
      footer={
        <>
          <Button label="Keep it" variant="plain" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Button
              label="Cancel the booking"
              loading={cancel.isPending}
              disabled={!reason.trim()}
              onPress={() =>
                cancel.mutate(
                  { id: b.id, reason: reason.trim() },
                  {
                    onSuccess: () => {
                      haptics.success();
                      onClose();
                    },
                    onError: () => haptics.error(),
                  },
                )
              }
            />
          </View>
        </>
      }>
      <NoteInput label="Why (they read it)" placeholder="Why? They read it" value={reason} onChangeText={setReason} maxLength={300} />
      {cancel.isError && (
        <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad }}>
          {describeError(cancel.error)}
        </Text>
      )}
    </TaskSheet>
  );
}
