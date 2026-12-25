import { router } from 'expo-router';
import { CalendarPlus, Check, Clock, DoorOpen, Hourglass, Languages, LifeBuoy, MessageSquareText, Video, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { BookingList } from '@/components/bookings/BookingList';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ConnectionLine } from '@/components/ConnectionLine';
import { Icon } from '@/components/Icon';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Face, hoursText, NoteInput, schoolWhen, StarInput, Stars, SubjectChips } from '@/components/support/parts';
import { SupportPlanner } from '@/components/support/teacher/SupportPlanner';
import { DateLeaf, roomText, sittingWhen, untilText } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useBookings } from '@/lib/api/bookings';
import { useMe } from '@/lib/api/queries';
import { bookedBy, isOpen, SUBJECT_LABEL, subjectsOf, useCancelSupportRequest, useRateSupport, useSupport, type SupportRequest, type SupportTeacherCard, type SupportTopic, type SupportView } from '@/lib/api/support';
import type { CardExtras, RequestExtras } from '@/lib/bookings/types';
import { useNow } from '@/lib/clock';
import { relativeDay } from '@/lib/schedule';

// Support lessons (the API's spec 36; the web's /support): extra help from a
// support teacher of the student's branch. The student asks one for a topic;
// the request joins a planned session with a seat, or waits for the teacher
// to plan one. Top to bottom: the lessons to come (each with its time and
// place, and a way to give the place up), the ones before (to rate), and the
// branch's support teachers. For students in the school's groups. Teachers
// get their planner at the same address (components/support/teacher): the
// ones the office made support teachers; the others see what they booked for
// their students (components/bookings).
export default function SupportScreen() {
  const me = useMe().data;
  // A teacher who isn't a support teacher books one for their students, where the API can (else they are told whose page it is).
  const { off } = useBookings();
  if (me?.kind !== 'teacher') return <StudentSupport />;
  return me.support || off ? <SupportPlanner /> : <BookingList />;
}

function StudentSupport() {
  const colors = useColors();
  const q = useSupport();
  const v = q.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <ConnectionLine />
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Extra help from a support teacher of your branch: ask for a topic, and they plan a time.
      </Text>
      {q.isPending ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={96} radius={16} />
          <Skeleton height={240} radius={16} />
        </View>
      ) : !v ? (
        q.error instanceof ApiError && q.error.code === 'enrolled_only' ? (
          <EmptyState icon={LifeBuoy} title="For SATMAKON students" message="Support lessons are for students in SATMAKON’s groups." />
        ) : (
          <ErrorState title="Couldn’t load support lessons" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <>
          <Requests v={v} />
          <Teachers v={v} />
        </>
      )}
    </ScrollView>
  );
}

function Heading({ children, right }: { children: string; right?: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
        {children}
      </Text>
      {right && (
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          {right}
        </Text>
      )}
    </View>
  );
}

function Fact({ icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ marginTop: 2 }}>
        <Icon as={icon} size={15} color={colors.ink3} />
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function Requests({ v }: { v: SupportView }) {
  const colors = useColors();
  const now = useNow();
  const open = v.requests.filter(isOpen).sort((a, b) => (a.session?.starts_at ?? '9').localeCompare(b.session?.starts_at ?? '9') || a.created_at.localeCompare(b.created_at));
  const past = v.requests.filter((r) => !isOpen(r));
  // What a teacher booked for them takes none of their own requests.
  const asked = open.filter((r) => !bookedBy(r)).length;
  return (
    <>
      <Heading right={`${asked} of ${v.open_limit} requests open`}>Your lessons</Heading>
      {open.length === 0 ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
              <Icon as={LifeBuoy} size={22} color={colors.accent} />
            </View>
            <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
              Stuck on something? Choose a support teacher below and ask for a topic. If they have a session of it planned, you join it at once.
            </Text>
          </View>
        </Card>
      ) : (
        open.map((r) => <OpenRequest key={r.id} r={r} now={now} />)
      )}
      {past.length > 0 && (
        <>
          <Heading>Before</Heading>
          <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface }}>
            {past.map((r, i) => (
              <View key={r.id} style={{ borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line }}>
                <PastRequest r={r} now={now} />
              </View>
            ))}
          </View>
        </>
      )}
    </>
  );
}

function OpenRequest({ r, now }: { r: SupportRequest; now: number }) {
  const colors = useColors();
  const cancel = useCancelSupportRequest();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const s = r.session;
  const first = r.teacher.name.split(' ')[0];
  const by = bookedBy(r);
  const on = !!s && now >= Date.parse(s.starts_at);
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        {s ? (
          <DateLeaf iso={s.starts_at} />
        ) : (
          <View aria-hidden style={{ width: 52, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2 }}>
            <Icon as={Hourglass} size={22} color={colors.ink3} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {r.topic.name}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {SUBJECT_LABEL[r.topic.subject]} with {r.teacher.name}
          </Text>
          {by && (
            <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
              Booked by {by.name}
            </Text>
          )}
          <View style={{ alignSelf: 'flex-start', marginTop: 6 }}>{s ? on ? <Chip label="On now" tone="primary" /> : <Chip label={untilText(s.starts_at, now)} tone="info" /> : <Chip label="Waiting for a time" tone="watch" />}</View>
        </View>
      </View>
      <View style={{ gap: 6, marginTop: 12 }}>
        {s ? (
          <>
            <Fact icon={Clock}>
              <Text variant="subhead" style={{ color: colors.ink }}>
                {sittingWhen(s.starts_at, s.ends_at)}
              </Text>
            </Fact>
            {!!s.room && (
              <Fact icon={DoorOpen}>
                <Text variant="subhead" style={{ color: colors.ink }}>
                  {roomText(s.room)}
                </Text>
              </Fact>
            )}
            {!!s.meeting_link && (
              <Fact icon={Video}>
                <Pressable onPress={() => void Linking.openURL(s.meeting_link)} hitSlop={8} accessibilityRole="link" accessibilityLabel="Join online">
                  <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
                    Join online
                  </Text>
                </Pressable>
              </Fact>
            )}
          </>
        ) : (
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Asked {relativeDay(Date.parse(r.created_at), now)}. {first} plans a time; you’ll get a notification.
          </Text>
        )}
        {!!s?.note && (
          <View style={{ borderLeftWidth: 2, borderLeftColor: colors.lineStrong, paddingLeft: 10, marginTop: 4 }}>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {s.note}
            </Text>
          </View>
        )}
        {!!r.note && (
          <Fact icon={MessageSquareText}>
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              You wrote: {r.note}
            </Text>
          </Fact>
        )}
      </View>

      {cancelling ? (
        <View style={{ gap: 10, marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: colors.surface2 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
            {by ? 'Can’t come?' : s ? 'Cancel your place?' : 'Take back the request?'}
          </Text>
          {!!s && (
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {by ? `${first} and ${by.name.split(' ')[0]} are told. You can ask for another time.` : `${first} is told, and your seat goes to someone else.`}
            </Text>
          )}
          <NoteInput label={`Why (optional, ${first} reads it)`} placeholder={`Why (optional, ${first} reads it)`} value={reason} onChangeText={setReason} maxLength={300} />
          {cancel.isError && (
            <Text variant="footnote" style={{ color: colors.bad }}>
              {describeError(cancel.error)}
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Keep it" variant="secondary" onPress={() => setCancelling(false)} style={{ flex: 1 }} />
            <Button label={by ? 'I can’t come' : s ? 'Cancel my place' : 'Take it back'} variant="destructive" loading={cancel.isPending} onPress={() => cancel.mutate({ id: r.id, reason: reason.trim() })} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <View style={{ marginTop: 10, gap: 4 }}>
          {r.can_cancel ? (
            <Pressable onPress={() => setCancelling(true)} hitSlop={8} accessibilityRole="button" style={{ minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' }}>
              <Text variant="footnote" weight="bold" style={{ color: colors.bad }}>
                {by ? 'I can’t come' : s ? 'Cancel my place' : 'Take back the request'}
              </Text>
            </Pressable>
          ) : (
            !!s &&
            !on && (
              <Text variant="footnote" style={{ color: colors.ink3 }}>
                Too close to the start to cancel here: tell {first} if you can’t come.
              </Text>
            )
          )}
          {!!s && r.can_cancel && !!r.cancel_until && (
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              You can cancel here until {schoolWhen(r.cancel_until)}.
            </Text>
          )}
        </View>
      )}
    </Card>
  );
}

const PAST_LABEL: Record<string, { label: string; tone: 'good' | 'bad' | 'neutral' }> = {
  done: { label: 'Had it', tone: 'good' },
  missed: { label: 'Didn’t come', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

function PastRequest({ r, now }: { r: SupportRequest; now: number }) {
  const colors = useColors();
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [open, setOpen] = useState(false);
  const rate = useRateSupport();
  const p = PAST_LABEL[r.status] ?? PAST_LABEL.cancelled!;
  const first = r.teacher.name.split(' ')[0];
  const when = r.session ? sittingWhen(r.session.starts_at, r.session.ends_at) : `Asked ${relativeDay(Date.parse(r.created_at), now)}`;
  const extra = (r as SupportRequest & RequestExtras).cancelled_by_who;
  const by = bookedBy(r);
  const who = extra === 'teacher' && by ? `by ${by.name.split(' ')[0]}` : r.cancelled_by === 'student' ? 'by you' : r.cancelled_by === 'teacher' ? `by ${first}` : r.cancelled_by === 'admin' ? 'by the office' : '';
  return (
    <View style={{ paddingHorizontal: 14, paddingVertical: 12, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
            {r.topic.name}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {r.teacher.name}, {when}
            {by ? `. Booked by ${by.name}` : ''}
          </Text>
        </View>
        <Chip label={p.label} tone={p.tone} />
      </View>
      {r.rating != null && <Stars value={r.rating} />}
      {r.status === 'cancelled' && (!!who || !!r.cancel_reason) && (
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          Cancelled {who}
          {r.cancel_reason ? `: ${r.cancel_reason}` : '.'}
        </Text>
      )}
      {!!r.feedback && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          You wrote: {r.feedback}
        </Text>
      )}
      {r.can_rate && !open && (
        <View style={{ alignSelf: 'flex-start', marginTop: 2 }}>
          <Button label="Rate it" variant="tonal" onPress={() => setOpen(true)} />
        </View>
      )}
      {open && (
        <View style={{ gap: 10, marginTop: 6, padding: 12, borderRadius: 12, backgroundColor: colors.surface2 }}>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            How was it? Only you and the office see who wrote it; {first} reads it without your name.
          </Text>
          <StarInput value={rating} onChange={setRating} />
          <NoteInput label="What you think" placeholder="What helped, or what could be better (optional)" value={feedback} onChangeText={setFeedback} maxLength={1000} />
          {rate.isError && (
            <Text variant="footnote" style={{ color: colors.bad }}>
              {describeError(rate.error)}
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Not now" variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
            <Button label="Send" disabled={rating === 0} loading={rate.isPending} onPress={() => rate.mutate({ id: r.id, rating, feedback: feedback.trim() }, { onSuccess: () => setOpen(false) })} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </View>
  );
}

function Teachers({ v }: { v: SupportView }) {
  return (
    <>
      <Heading>Support teachers</Heading>
      {v.teachers.length === 0 ? <EmptyState icon={LifeBuoy} title="No support teachers yet" message="Your branch hasn’t named its support teachers yet. Ask at the office." /> : [...v.teachers].sort((a, b) => Number(!!(b as CardExtras).yours) - Number(!!(a as CardExtras).yours)).map((t) => <TeacherCard key={t.id} t={t} topics={v.topics} />)}
    </>
  );
}

function TeacherCard({ t, topics }: { t: SupportTeacherCard; topics: SupportTopic[] }) {
  const colors = useColors();
  const [more, setMore] = useState(false);
  const { yours, yours_with: withWhom = [] } = t as SupportTeacherCard & CardExtras;
  const topicName = new Map(topics.map((x) => [x.id, x.name]));
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <Face id={t.id} name={t.name} photo={t.photo_url} size={52} />
        <View style={{ flex: 1 }}>
          <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
            {t.name}
          </Text>
          {yours && (
            <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
              {withWhom.length > 0 ? `Works with ${withWhom.map((p) => p.name).join(' and ')}` : 'Works with your teacher'}
            </Text>
          )}
          {!!t.headline && (
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {t.headline}
            </Text>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            <SubjectChips subjects={subjectsOf(t.subjects)} />
          </View>
        </View>
      </View>
      {!!t.bio && (
        <Pressable onPress={() => setMore((m) => !m)} disabled={t.bio.length <= 160} accessibilityRole={t.bio.length > 160 ? 'button' : undefined} accessibilityState={t.bio.length > 160 ? { expanded: more } : undefined} style={{ marginTop: 12 }}>
          <Text variant="footnote" numberOfLines={more ? undefined : 3} style={{ color: colors.ink2 }}>
            {t.bio}
          </Text>
          {!more && t.bio.length > 160 && (
            <Text variant="footnote" weight="bold" style={{ color: colors.accent, marginTop: 2 }}>
              More
            </Text>
          )}
        </Pressable>
      )}
      <View style={{ gap: 6, marginTop: 12 }}>
        <Fact icon={Clock}>
          <Text variant="footnote" style={{ color: t.hours.length > 0 ? colors.ink : colors.ink3 }}>
            {t.hours.length > 0 ? hoursText(t.hours) : 'No hours set yet'}
          </Text>
        </Fact>
        {!!t.room && (
          <Fact icon={DoorOpen}>
            <Text variant="footnote" style={{ color: colors.ink }}>
              {roomText(t.room)}
            </Text>
          </Fact>
        )}
        {!!t.languages && (
          <Fact icon={Languages}>
            <Text variant="footnote" style={{ color: colors.ink }}>
              {t.languages}
            </Text>
          </Fact>
        )}
      </View>
      {t.sessions.length > 0 && (
        <View style={{ marginTop: 12, borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            PLANNED, WITH SEATS
          </Text>
          {t.sessions.slice(0, 4).map((s) => (
            <View key={s.id}>
              <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
                {topicName.get(s.topic_id) ?? 'A topic'}
              </Text>
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                {sittingWhen(s.starts_at, s.ends_at)}, {s.seats_left === 1 ? '1 seat' : `${s.seats_left} seats`} left
              </Text>
            </View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
        <Icon as={Check} size={14} color={colors.ink3} />
        <Text variant="footnote" style={{ color: colors.ink3, flex: 1 }}>
          {t.lessons_done > 0 ? `${t.lessons_done} ${t.lessons_done === 1 ? 'lesson' : 'lessons'} given` : 'New support teacher'}
        </Text>
      </View>
      <View style={{ marginTop: 10 }}>
        <Button label="Ask for help" icon={CalendarPlus} onPress={() => router.push({ pathname: '/support/ask', params: { teacher: String(t.id) } })} />
      </View>
    </Card>
  );
}
