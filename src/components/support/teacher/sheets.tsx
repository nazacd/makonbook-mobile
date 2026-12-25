import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TaskSheet } from '@/components/rating/teacher/TaskSheet';
import { hoursText, NoteInput } from '@/components/support/parts';
import { sittingWhen } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { SUBJECT_LABEL, useCancelSession, useChangeSession, usePlanSession, useTurnDown, WEEKDAYS, type SupportPlanner, type SupportSession, type SupportTopic, type SupportWindow } from '@/lib/api/support';
import { useNow } from '@/lib/clock';
import { addDays, formatDate, schoolDate } from '@/lib/schedule';

import { ClockSetter, FieldLabel, fitsHours, fromSchool, Nudge, NumberStepper, shiftClock, startsIn, SwitchRow, weekdayOf } from './parts';

// The planner's short tasks, each a sheet over it (the web's modals): saying
// why (turning a request down, taking a student out, cancelling a session),
// changing a planned session, planning one, and one window of the weekly hours.

function Problem({ error }: { error: unknown }) {
  const colors = useColors();
  return (
    <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad }}>
      {describeError(error)}
    </Text>
  );
}

/** Asks why, then cancels a session or closes a request (turned down, or taken out of a session). */
export function ReasonSheet({ title, subtitle, action, id, kind, needed = false, onClose }: { title: string; subtitle: string; action: string; id: string; kind: 'session' | 'request'; /** A teacher booked it: they have to know why. */ needed?: boolean; onClose: () => void }) {
  const cancelSession = useCancelSession();
  const turnDown = useTurnDown();
  const m = kind === 'session' ? cancelSession : turnDown;
  const [reason, setReason] = useState('');
  return (
    <TaskSheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          <Button label="Back" variant="plain" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Button label={action} loading={m.isPending} disabled={needed && !reason.trim()} onPress={() => m.mutate({ id, reason: reason.trim() }, { onSuccess: onClose, onError: () => haptics.error() })} />
          </View>
        </>
      }>
      <FieldLabel>Why (they read it)</FieldLabel>
      <NoteInput label="Why (they read it)" value={reason} onChangeText={setReason} maxLength={300} />
      {m.isError && <Problem error={m.error} />}
    </TaskSheet>
  );
}

/** A planned session's seats, room, link, note and whether new requests join it. Its time and topic don't change: cancel it and plan another. */
export function ChangeSheet({ s, onClose }: { s: SupportSession; onClose: () => void }) {
  const change = useChangeSession();
  const [capacity, setCapacity] = useState(s.capacity);
  const [room, setRoom] = useState(s.room);
  const [link, setLink] = useState(s.meeting_link);
  const [note, setNote] = useState(s.note);
  const [open, setOpen] = useState(s.open);
  const tooFew = capacity < s.taken;
  return (
    <TaskSheet
      title="Change the session"
      subtitle={`${s.topic.name}, ${sittingWhen(s.starts_at, s.ends_at)}. Its students are told when the room, the link or the note changes.`}
      onClose={onClose}
      footer={
        <>
          <Button label="Back" variant="plain" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Button label="Save" loading={change.isPending} disabled={tooFew || capacity < 1} onPress={() => change.mutate({ id: s.id, capacity, room: room.trim(), meeting_link: link.trim(), note: note.trim(), open }, { onSuccess: onClose, onError: () => haptics.error() })} />
          </View>
        </>
      }>
      <NumberStepper label="Seats" value={capacity} onChange={setCapacity} min={Math.max(1, s.taken)} max={50} invalid={tooFew} hint={tooFew ? `${s.taken} students are in it already.` : undefined} />
      <TextField label="Room" value={room} onChangeText={setRoom} maxLength={80} on="surface" />
      <TextField label="Online lesson link" value={link} onChangeText={setLink} maxLength={500} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} on="surface" />
      <SwitchRow label="New requests join it" value={open} onChange={setOpen} />
      <FieldLabel>A note for the students</FieldLabel>
      <NoteInput label="A note for the students" value={note} onChangeText={setNote} maxLength={1000} placeholder="Bring your last mock test" />
      {change.isError && <Problem error={change.error} />}
    </TaskSheet>
  );
}

/**
 * Plans a session (the web's PlanModal): a topic, a day with hours in the next
 * two weeks (or later, up to the 60 days the API takes), a free start every
 * half hour inside those hours, moved by five minutes if need be, then the
 * length, the seats, where, a note, and whether later requests join it. The
 * students waiting for the topic join it, oldest request first. The API checks
 * every rule again and answers `invalid_support` or `support_clash`.
 */
export function PlanSheet({ p, topic: given, onClose, onPlanned }: { p: SupportPlanner; topic?: SupportTopic; onClose: () => void; onPlanned: (r: { joined: number; clashed: number; starts_at: string | null }) => void }) {
  const colors = useColors();
  const now = useNow();
  const plan = usePlanSession();
  const today = schoolDate(now);
  const waitingOf = new Map(p.waiting.map((w) => [w.topic.id, w.requests.length]));
  const topics = [...p.topics].sort((a, b) => (waitingOf.get(b.id) ?? 0) - (waitingOf.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  const [topicId, setTopicId] = useState(given?.id ?? topics[0]?.id ?? 0);
  const [choosing, setChoosing] = useState(false);
  const topic = p.topics.find((x) => x.id === topicId);
  const [minutes, setMinutes] = useState(topic?.minutes ?? 60);
  const [capacity, setCapacity] = useState(topic?.capacity ?? 6);
  const [later, setLater] = useState(false);
  // The days with hours in the next two weeks, from today; "Later" goes on to the last day the API takes.
  const daysIn = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, i)).filter((d) => p.hours.some((w) => w.weekday === weekdayOf(d)));
  const days = daysIn(later ? 61 : 15);
  /** Whether [start, start + minutes) is over another of their planned sessions. */
  const busy = (d: string, t: string, m: number) => {
    const a = Date.parse(fromSchool(d, t));
    return p.sessions.some((s) => Date.parse(s.starts_at) < a + m * 60_000 && Date.parse(s.ends_at) > a);
  };
  const free = (d: string, m: number) => startsIn(p.hours, d, m).filter((t) => Date.parse(fromSchool(d, t)) > now && !busy(d, t, m));
  // The first day with a free start, not a full one.
  const [date, setDate] = useState(() => days.find((d) => free(d, minutes).length > 0) ?? days[0] ?? today);
  const slots = free(date, minutes);
  const [time, setTime] = useState(slots[0] ?? '');
  const [room, setRoom] = useState('');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(true);
  const pickTopic = (t: SupportTopic) => {
    haptics.selection();
    setTopicId(t.id);
    setMinutes(t.minutes);
    setCapacity(t.capacity);
    setChoosing(false);
  };
  const pickDay = (d: string) => {
    setDate(d);
    setTime(free(d, minutes)[0] ?? '');
  };
  const fits = time !== '' && fitsHours(p.hours, date, time, minutes);
  const past = time !== '' && Date.parse(fromSchool(date, time)) <= now;
  const clash = time !== '' && busy(date, time, minutes);
  const dayHours = p.hours.filter((w) => w.weekday === weekdayOf(date));
  const dayName = WEEKDAYS[weekdayOf(date) - 1]!;
  const waiting = waitingOf.get(topicId) ?? 0;
  const joining = Math.min(waiting, capacity);
  /** Five minutes either way from the chosen start, or from where the day's hours begin. */
  const nudge = (by: number) => {
    const from = time || [...dayHours].sort((a, b) => a.starts.localeCompare(b.starts))[0]?.starts;
    if (from) setTime(time ? shiftClock(from, by) : from);
  };
  const submit = () =>
    plan.mutate(
      { topic_id: topicId, starts_at: fromSchool(date, time), minutes, capacity, room: room.trim(), meeting_link: link.trim(), note: note.trim(), open },
      {
        onSuccess: (r) => {
          haptics.success();
          onPlanned({ joined: r.joined, clashed: r.clashed, starts_at: r.planner.sessions.find((s) => s.id === r.session)?.starts_at ?? null });
        },
        onError: () => haptics.error(),
      },
    );

  if (p.hours.length === 0) {
    return (
      <TaskSheet title="Plan a session" onClose={onClose} footer={<View style={{ flex: 1 }}><Button label="OK" onPress={onClose} /></View>}>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          Sessions are planned inside your weekly hours, and you have none yet. Add them under Your card.
        </Text>
      </TaskSheet>
    );
  }
  return (
    <TaskSheet
      title="Plan a session"
      subtitle="Inside your weekly hours. The students waiting for its topic join it, oldest request first."
      onClose={onClose}
      maxHeight="92%"
      footer={
        <>
          <Button label="Cancel" variant="plain" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Button label={waiting > 0 ? `Plan it, ${joining} ${joining === 1 ? 'student joins' : 'students join'}` : 'Plan it'} loading={plan.isPending} disabled={!topic || !time || !fits || past || clash || minutes < 15 || capacity < 1} onPress={submit} />
          </View>
        </>
      }>
      <View style={{ gap: 8 }}>
        <FieldLabel>Topic</FieldLabel>
        {choosing || !topic ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="Topic" style={{ gap: 8 }}>
            {topics.map((x) => {
              const on = x.id === topicId;
              const hint = `${SUBJECT_LABEL[x.subject]}${waitingOf.get(x.id) ? `, ${waitingOf.get(x.id)} waiting` : ''}`;
              return (
                <Pressable key={x.id} onPress={() => pickTopic(x)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${x.name}. ${hint}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1.5, borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.accentTint : colors.surface }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.primary : colors.lineStrong, alignItems: 'center', justifyContent: 'center' }}>{on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} />}</View>
                  <View style={{ flex: 1 }}>
                    <Text variant="subhead" weight="bold" style={{ color: on ? colors.accent : colors.ink }}>
                      {x.name}
                    </Text>
                    <Text variant="footnote" style={{ color: colors.ink2 }}>
                      {hint}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingLeft: 12, borderRadius: 12, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.accentTint }}>
            <View style={{ flex: 1, paddingVertical: 8 }}>
              <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
                {topic.name}
              </Text>
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                {SUBJECT_LABEL[topic.subject]}
                {waiting ? `, ${waiting} waiting` : ''}
              </Text>
            </View>
            {topics.length > 1 && <Button label="Change" variant="plain" onPress={() => setChoosing(true)} accessibilityHint="Choose another topic" />}
          </View>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <FieldLabel>Day</FieldLabel>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {!days.includes(date) && <Chip label={formatDate(date)} selected onPress={() => {}} />}
          {days.map((d) => (
            <Chip key={d} label={d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : formatDate(d)} selected={d === date} onPress={() => pickDay(d)} />
          ))}
          {!later && daysIn(61).length > days.length && <Chip label="Later" onPress={() => setLater(true)} />}
        </ScrollView>
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          {dayHours.length ? `Your hours on ${dayName}: ${hoursText(dayHours).replace(/^\S+ /, '')}` : `You have no hours on ${dayName}s.`}
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <FieldLabel>Starts at</FieldLabel>
        {slots.length === 0 && dayHours.length > 0 && (
          <Text variant="footnote" style={{ color: colors.ink3 }}>
            No free time left that day for {minutes} minutes.
          </Text>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {time !== '' && !slots.includes(time) && <Chip label={time} selected onPress={() => {}} />}
          {slots.map((t) => (
            <Chip key={t} label={t} selected={t === time} onPress={() => setTime(t)} />
          ))}
        </View>
        {dayHours.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="footnote" style={{ flex: 1.4, color: colors.ink2 }}>
              Another time
            </Text>
            <Nudge text="−5 min" label="Start 5 minutes earlier" onPress={() => nudge(-5)} />
            <Nudge text="+5 min" label="Start 5 minutes later" onPress={() => nudge(5)} />
          </View>
        )}
        {time !== '' && (past || !fits || clash) && (
          <Text variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.bad }}>
            {past ? 'That time has passed.' : !fits ? 'That doesn’t fit inside your hours: change the time or the length, or add hours under Your card.' : 'You have another session then.'}
          </Text>
        )}
      </View>

      <View>
        <NumberStepper label="Minutes" value={minutes} onChange={setMinutes} min={15} max={180} step={5} />
        <NumberStepper label="Seats" value={capacity} onChange={setCapacity} min={1} max={50} />
      </View>
      <TextField label="Room" value={room} onChangeText={setRoom} maxLength={80} placeholder={p.profile.room || 'Room 4'} on="surface" />
      <TextField label="Online lesson link" value={link} onChangeText={setLink} maxLength={500} placeholder={p.profile.meeting_link || 'https://'} keyboardType="url" autoCapitalize="none" autoCorrect={false} on="surface" />
      <View style={{ gap: 6 }}>
        <FieldLabel>A note for the students (optional)</FieldLabel>
        <NoteInput label="A note for the students (optional)" value={note} onChangeText={setNote} maxLength={1000} placeholder="Bring your last mock test" />
      </View>
      <SwitchRow label="Students who ask later join it too" value={open} onChange={setOpen} />
      {plan.isError && <Problem error={plan.error} />}
    </TaskSheet>
  );
}

/** One window of the weekly hours: its day, from when, to when (school time). */
export function WindowSheet({ window: w, isNew, onDone, onClose }: { window: SupportWindow; isNew: boolean; onDone: (w: SupportWindow) => void; onClose: () => void }) {
  const colors = useColors();
  const [weekday, setWeekday] = useState(w.weekday);
  const [starts, setStarts] = useState(w.starts);
  const [ends, setEnds] = useState(w.ends);
  const bad = ends <= starts;
  return (
    <TaskSheet
      title={isNew ? 'Add a window' : 'Change the window'}
      subtitle="School time. A window is a day and the hours you can give a support lesson in."
      onClose={onClose}
      footer={
        <>
          <Button label="Back" variant="plain" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Button label="Done" disabled={bad} onPress={() => onDone({ weekday, starts, ends })} />
          </View>
        </>
      }>
      <View style={{ gap: 8 }}>
        <FieldLabel>Day</FieldLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Day">
          {WEEKDAYS.map((d, i) => (
            <Chip key={d} label={d} selected={weekday === i + 1} onPress={() => setWeekday(i + 1)} />
          ))}
        </View>
      </View>
      <ClockSetter label="From" value={starts} onChange={setStarts} />
      <ClockSetter label="To" value={ends} onChange={setEnds} invalid={bad} />
      {bad && (
        <Text variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.bad }}>
          The end must be after the start.
        </Text>
      )}
    </TaskSheet>
  );
}
