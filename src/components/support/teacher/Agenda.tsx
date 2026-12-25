import { CalendarPlus, ChevronLeft, ChevronRight, DoorOpen, Users, Video, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Face, schoolWhen } from '@/components/support/parts';
import { roomText, sittingWhen, untilText } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { SUBJECT_LABEL, useCloseSession, useSetMissed, type SupportPlanner, type SupportSession, type SupportSessionStudent, type SupportTopic, type SupportWaiting } from '@/lib/api/support';
import { useNow } from '@/lib/clock';
import { addDays, formatDate, relativeDay, schoolClock, schoolDate } from '@/lib/schedule';

import { BookedBy, bookingsOf, cancelWords, MoveSheet, NeedNewTime } from './Booked';
import { weekdayOf } from './parts';
import { ChangeSheet, ReasonSheet } from './sheets';

// The planner's Lessons (the web's Lessons and Past, as one agenda): who is
// waiting for which topic on top, then a week at a time, each day a heading
// over its sessions. The weeks before hold what was held or cancelled (the
// web's Past tab: the API gives 60 days of it), this week and the next ones
// what is planned. A planned session shows its students, to take out before
// the start and to mark as not come after it, and is closed, changed or
// cancelled from its card; a held one takes marks for a week after its end.

const WEEK_MS = 7 * 86_400_000;

const dayOf = (iso: string) => schoolDate(Date.parse(iso));
const mondayOf = (date: string) => addDays(date, 1 - weekdayOf(date));
/** How many weeks from this one a day's week is: 0 this week, 1 the next, -1 the last. */
export const weekOf = (date: string, today: string) => Math.round((Date.parse(`${mondayOf(date)}T00:00:00Z`) - Date.parse(`${mondayOf(today)}T00:00:00Z`)) / WEEK_MS);
/** The week a moment falls in, counted from this one. */
export const weekOfMoment = (iso: string, now: number) => weekOf(dayOf(iso), schoolDate(now));

function Heading({ children, right }: { children: string; right?: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
        {children}
      </Text>
      {!!right && (
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          {right}
        </Text>
      )}
    </View>
  );
}

function Fact({ icon, children }: { icon: LucideIcon; children: ReactNode }) {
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

/** A quiet action in a row: "Turn down", "Take out". */
function Quiet({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={hint} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 10, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
      <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Lessons({ p, week, onWeek, onPlan }: { p: SupportPlanner; /** The week on screen, counted from this one. */ week: number; onWeek: (week: number) => void; onPlan: (t: SupportTopic) => void }) {
  const colors = useColors();
  const now = useNow();
  const today = schoolDate(now);
  const waiting = p.waiting.reduce((n, w) => n + w.requests.length, 0);

  const monday = addDays(mondayOf(today), 7 * week);
  const sunday = addDays(monday, 6);
  const all = [...p.sessions, ...p.history];
  // The week's sessions by their day at the school; this week also keeps what is still to close from before it.
  const shown = all.filter((s) => {
    const d = dayOf(s.starts_at);
    return (d >= monday && d <= sunday) || (week === 0 && s.status === 'scheduled' && d < monday);
  });
  const byDay = new Map<string, SupportSession[]>();
  for (const s of [...shown].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) byDay.set(dayOf(s.starts_at), [...(byDay.get(dayOf(s.starts_at)) ?? []), s]);
  const weeks = all.map((s) => weekOf(dayOf(s.starts_at), today));
  const first = Math.min(0, ...weeks);
  const last = Math.max(1, ...weeks);
  const next = p.sessions.find((s) => dayOf(s.starts_at) > sunday);
  const range = `${formatDate(monday).slice(5)} to ${formatDate(sunday).slice(5)}`;
  const name = week === 0 ? 'This week' : week === 1 ? 'Next week' : week === -1 ? 'Last week' : range;
  const count = `${shown.length} ${shown.length === 1 ? 'session' : 'sessions'}`;

  return (
    <View style={{ gap: 14 }}>
      {/* What a teacher booked and something happened to since comes first. */}
      <NeedNewTime sessions={p.sessions} />
      <Heading right={waiting > 0 ? `${waiting} ${waiting === 1 ? 'student' : 'students'}` : undefined}>Waiting for a time</Heading>
      {p.waiting.length === 0 ? (
        <Card>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Nobody is waiting. When a student asks you for a topic, it shows here and you get a notification.
          </Text>
        </Card>
      ) : (
        p.waiting.map((w) => <WaitingTopic key={w.topic.id} w={w} now={now} onPlan={() => onPlan(w.topic)} />)
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
        <View style={{ flex: 1 }}>
          <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
            {name}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink3 }}>
            {name === range ? count : `${range}, ${count}`}
          </Text>
        </View>
        <WeekButton icon={ChevronLeft} hint="The week before" disabled={week <= first} onPress={() => onWeek(week - 1)} />
        {week !== 0 && <WeekButton label="This week" hint="Back to this week" onPress={() => onWeek(0)} />}
        <WeekButton icon={ChevronRight} hint="The week after" disabled={week >= last} onPress={() => onWeek(week + 1)} />
      </View>

      {byDay.size === 0 ? (
        <Card>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {week < 0
              ? 'Nothing that week. The sessions you held or cancelled in the last 60 days show here.'
              : p.sessions.length === 0
                ? 'No sessions planned. Plan one for a topic students are waiting for, or one they can join.'
                : next
                  ? `Nothing planned ${week === 0 ? 'this week' : 'that week'}. The next session is on ${formatDate(dayOf(next.starts_at))}.`
                  : `Nothing planned ${week === 0 ? 'this week' : 'that week'}.`}
          </Text>
        </Card>
      ) : (
        [...byDay].map(([day, sessions]) => (
          <View key={day} style={{ gap: 10 }}>
            <Text variant="micro" accessibilityRole="header" style={{ color: day === today ? colors.accent : colors.ink3, marginTop: 4 }}>
              {day === today ? `Today, ${formatDate(day)}` : day === addDays(today, 1) ? `Tomorrow, ${formatDate(day)}` : day === addDays(today, -1) ? `Yesterday, ${formatDate(day)}` : formatDate(day)}
            </Text>
            {sessions.map((s) => (s.status === 'scheduled' ? <PlannedSession key={s.id} s={s} now={now} /> : <PastSession key={s.id} s={s} now={now} />))}
          </View>
        ))
      )}
    </View>
  );
}

function WeekButton({ icon, label, hint, disabled, onPress }: { icon?: LucideIcon; label?: string; hint: string; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={hint} accessibilityState={{ disabled }} style={({ pressed }) => ({ minWidth: 44, height: 44, paddingHorizontal: label ? 12 : 0, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.line : colors.surface2, opacity: disabled ? 0.35 : 1 })}>
      {icon ? (
        <Icon as={icon} size={20} color={colors.ink} strokeWidth={2} />
      ) : (
        <Text variant="footnote" weight="bold" maxFontSizeMultiplier={1.3} style={{ color: colors.ink }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// Waiting ---------------------------------------------------------------------------

function WaitingTopic({ w, now, onPlan }: { w: SupportWaiting; now: number; onPlan: () => void }) {
  const colors = useColors();
  const [turning, setTurning] = useState<{ id: string; name: string } | null>(null);
  return (
    <Card>
      <Text variant="headline" style={{ color: colors.ink }}>
        {w.topic.name}
      </Text>
      <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
        {SUBJECT_LABEL[w.topic.subject]}, {w.requests.length === 1 ? 'one student' : `${w.requests.length} students`} waiting, usually {w.topic.minutes} minutes for up to {w.topic.capacity}
      </Text>
      <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
        {w.requests.map((r, i) => (
          <View key={r.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line }}>
            <Face id={r.student.id} name={r.student.name} size={34} kind="student" />
            <View style={{ flex: 1 }}>
              <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                {r.student.name}
              </Text>
              {!!r.note && (
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {r.note}
                </Text>
              )}
              <Text variant="caption" style={{ color: colors.ink3, marginTop: 2 }}>
                Asked {relativeDay(Date.parse(r.created_at), now)}
              </Text>
            </View>
            <Quiet label="Turn down" hint={`Turn down ${r.student.name}’s request`} onPress={() => setTurning({ id: r.id, name: r.student.name })} />
          </View>
        ))}
      </View>
      <View style={{ marginTop: 4 }}>
        <Button label="Plan a time" icon={CalendarPlus} variant="tonal" onPress={onPlan} accessibilityHint={w.topic.name} />
      </View>
      {turning && <ReasonSheet title={`Turn down ${turning.name.split(' ')[0]}’s request?`} subtitle={`${w.topic.name}. They are told, with your reason.`} action="Turn down" id={turning.id} kind="request" onClose={() => setTurning(null)} />}
    </Card>
  );
}

// A session ---------------------------------------------------------------------------

/** The hours of a session on its card (its day is the heading above): "15:00 to 16:00". */
function Hours({ s, muted = false }: { s: SupportSession; muted?: boolean }) {
  const colors = useColors();
  return (
    <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 18, lineHeight: 24, color: muted ? colors.ink2 : colors.ink, fontVariant: ['tabular-nums'] }}>
      {schoolClock(Date.parse(s.starts_at))} to {schoolClock(Date.parse(s.ends_at))}
    </Text>
  );
}

function PlannedSession({ s, now }: { s: SupportSession; now: number }) {
  const colors = useColors();
  const started = now >= Date.parse(s.starts_at);
  const over = now >= Date.parse(s.ends_at);
  const [changing, setChanging] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [moving, setMoving] = useState(false);
  const [removing, setRemoving] = useState<SupportSessionStudent | null>(null);
  const close = useCloseSession();
  const booked = s.students.filter((x) => x.status !== 'cancelled');
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 10, rowGap: 4 }}>
        <Hours s={s} />
        {over ? <Chip label="Over, to close" tone="watch" /> : started ? <Chip label="On now" tone="primary" /> : <Chip label={untilText(s.starts_at, now)} tone="info" />}
      </View>
      <Text variant="headline" style={{ color: colors.ink, marginTop: 2 }}>
        {s.topic.name}
      </Text>
      <View style={{ gap: 6, marginTop: 10 }}>
        {!!s.room && (
          <Fact icon={DoorOpen}>
            <Text variant="subhead" style={{ color: colors.ink }}>
              {roomText(s.room)}
            </Text>
          </Fact>
        )}
        {!!s.meeting_link && (
          <Fact icon={Video}>
            <Pressable onPress={() => void Linking.openURL(s.meeting_link)} hitSlop={10} accessibilityRole="link" accessibilityLabel="Online: open the lesson’s link" style={{ alignSelf: 'flex-start' }}>
              <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
                Online
              </Text>
            </Pressable>
          </Fact>
        )}
        <Fact icon={Users}>
          <Text variant="subhead" style={{ color: colors.ink }}>
            {s.taken} of {s.capacity} seats{s.open ? '' : ', closed to new requests'}
          </Text>
        </Fact>
      </View>
      {!!s.note && (
        <View style={{ borderLeftWidth: 2, borderLeftColor: colors.lineStrong, paddingLeft: 10, marginTop: 10 }}>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {s.note}
          </Text>
        </View>
      )}
      <BookedBy s={s} />
      {booked.length > 0 ? (
        <View style={{ marginTop: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}>
          {booked.map((st, i) => (
            <View key={st.request_id} style={{ borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line, paddingLeft: 12, paddingRight: started ? 12 : 2, paddingVertical: 6 }}>
              <StudentLine st={st} size={30} markable={started} note={st.note} action={started ? undefined : <Quiet label="Take out" hint={`Take ${st.student.name} out`} onPress={() => setRemoving(st)} />} />
            </View>
          ))}
        </View>
      ) : (
        <Text variant="footnote" style={{ color: colors.ink3, marginTop: 12 }}>
          {s.open ? 'Nobody yet: students asking for this topic join it.' : 'Nobody in it.'}
        </Text>
      )}
      {started ? (
        <View style={{ gap: 8, marginTop: 12 }}>
          <Button label="Close the session" loading={close.isPending} onPress={() => close.mutate(s.id, { onSuccess: () => haptics.success(), onError: () => haptics.error() })} />
          <Text variant="footnote" style={{ color: colors.ink3 }}>
            Mark who didn’t come: everyone else had the lesson. A session nobody closes closes itself a day after it ends.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 4, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {/* Moving came with the bookings: an older API can't. */}
            {bookingsOf(s) && (
              <View style={{ flex: 1 }}>
                <Button label="Move" variant="secondary" onPress={() => setMoving(true)} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Button label="Change" variant="secondary" onPress={() => setChanging(true)} />
            </View>
            {!bookingsOf(s) && <Button label="Cancel the session" variant="destructive" onPress={() => setCancelling(true)} />}
          </View>
          {bookingsOf(s) && <Button label="Cancel the session" variant="destructive" onPress={() => setCancelling(true)} />}
        </View>
      )}
      {close.isError && (
        <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad, marginTop: 8 }}>
          {describeError(close.error)}
        </Text>
      )}
      {moving && <MoveSheet s={s} onClose={() => setMoving(false)} />}
      {changing && <ChangeSheet s={s} onClose={() => setChanging(false)} />}
      {cancelling && (
        <ReasonSheet title="Cancel this session?" subtitle={cancelWords(s)} action="Cancel the session" id={s.id} kind="session" needed={(bookingsOf(s)?.length ?? 0) > 0} onClose={() => setCancelling(false)} />
      )}
      {removing && (
        <ReasonSheet
          title={`Take ${removing.student.name.split(' ')[0]} out?`}
          subtitle={`${s.topic.name}, ${sittingWhen(s.starts_at, s.ends_at)}. Their request is closed and they are told, with your reason.`}
          action="Take out"
          id={removing.request_id}
          kind="request"
          onClose={() => setRemoving(null)}
        />
      )}
    </Card>
  );
}

const STUDENT_PAST: Record<string, { label: string; tone: 'good' | 'bad' | 'neutral' }> = {
  done: { label: 'Had it', tone: 'good' },
  missed: { label: 'Didn’t come', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  booked: { label: 'Booked', tone: 'neutral' },
};

/** A session that was held or cancelled: who had it, who didn't come (to mark for a week after its end), and why it was cancelled. */
function PastSession({ s, now }: { s: SupportSession; now: number }) {
  const colors = useColors();
  const markable = s.status === 'done' && now < Date.parse(s.ends_at) + WEEK_MS;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 10, rowGap: 4 }}>
        <Hours s={s} muted />
        {s.status === 'cancelled' ? <Chip label="Cancelled" /> : <Chip label="Held" tone="good" />}
      </View>
      <Text variant="headline" style={{ color: colors.ink, marginTop: 2 }}>
        {s.topic.name}
      </Text>
      {!!s.room && (
        <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
          {roomText(s.room)}
        </Text>
      )}
      {s.status === 'cancelled' && !!s.cancel_reason && (
        <Text variant="footnote" style={{ color: colors.ink3, marginTop: 6 }}>
          Why: {s.cancel_reason}
        </Text>
      )}
      {(bookingsOf(s)?.length ?? 0) > 0 && (
        <Text variant="footnote" style={{ color: colors.ink2, marginTop: 4 }}>
          Booked by {bookingsOf(s)!.map((x) => x.teacher.name).join(' and ')}
        </Text>
      )}
      {s.students.length > 0 && (
        <View style={{ gap: 4, marginTop: 10 }}>
          {s.students.map((st) => (
            <StudentLine key={st.request_id} st={st} size={26} markable={markable && st.status !== 'cancelled'} action={<Chip label={STUDENT_PAST[st.status]?.label ?? st.status} tone={STUDENT_PAST[st.status]?.tone} />} />
          ))}
        </View>
      )}
      {markable && (
        <Text variant="caption" style={{ color: colors.ink3, marginTop: 8 }}>
          You can mark who didn’t come until {schoolWhen(new Date(Date.parse(s.ends_at) + WEEK_MS).toISOString())}.
        </Text>
      )}
    </Card>
  );
}

/** A student of a session: their face and name, then the mark of whether they came (once it can be given) or what the card gives instead. */
function StudentLine({ st, size, markable, note, action }: { st: SupportSessionStudent; size: number; markable: boolean; note?: string; action?: ReactNode }) {
  const colors = useColors();
  const set = useSetMissed();
  const missed = st.status === 'missed';
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
        <Face id={st.student.id} name={st.student.name} size={size} kind="student" />
        <View style={{ flex: 1 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
            {st.student.name}
          </Text>
          {!!note && (
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {note}
            </Text>
          )}
        </View>
        {markable ? (
          <Pressable
            onPress={() => set.mutate({ id: st.request_id, missed: !missed }, { onError: () => haptics.error() })}
            disabled={set.isPending}
            hitSlop={6}
            accessibilityRole="switch"
            accessibilityState={{ checked: missed, disabled: set.isPending }}
            accessibilityLabel={`${st.student.name} didn’t come`}
            style={{ minHeight: 44, justifyContent: 'center', opacity: set.isPending ? 0.6 : 1 }}>
            <View style={{ height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center', borderWidth: 1, borderColor: missed ? colors.bad : colors.line, backgroundColor: missed ? colors.badTint : colors.surface2 }}>
              <Text variant="footnote" weight="bold" style={{ color: missed ? colors.bad : colors.ink2 }}>
                {missed ? 'Didn’t come' : 'Came'}
              </Text>
            </View>
          </Pressable>
        ) : (
          action
        )}
      </View>
      {set.isError && (
        <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad, marginBottom: 4 }}>
          {describeError(set.error)}
        </Text>
      )}
    </View>
  );
}
