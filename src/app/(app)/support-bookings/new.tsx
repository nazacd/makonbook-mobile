import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, ChevronDown, ChevronUp, LifeBuoy, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { refusalWords, whyNotWords } from '@/components/bookings/words';
import { SlotPicker } from '@/components/bookings/SlotPicker';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Face, NoteInput, schoolWhen } from '@/components/support/parts';
import { SwitchRow } from '@/components/support/teacher/parts';
import { groupTitle } from '@/components/TeacherGroupRow';
import { roomText } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { refusedWith, useBook, useBooking, useBookingOptions, useChangeBooking } from '@/lib/api/bookings';
import { useMe } from '@/lib/api/queries';
import { SUBJECT_LABEL, type Subject } from '@/lib/api/support';
import { busyOf, clashes, doubts, firstNames, overlaps, ranked } from '@/lib/bookings/slots';
import type { Booking, BookingOptions, JoinSlot, Slot } from '@/lib/bookings/types';
import { schoolClock } from '@/lib/schedule';

// "Book support" (a teacher; the API's section on bookings): their own
// students, a free time of their support teacher, a topic, one button. The
// best time and the topic they use are chosen already, so it can be two
// presses from a student's row. The same page changes a booking (`booking`):
// another time, topic, other students; a cancelled one is booked again.

type Topic = { id: number } | { text: string } | null;

export default function BookSupport() {
  const params = useLocalSearchParams<{ group?: string; students?: string; booking?: string }>();
  const groups = useMe().data?.groups ?? [];
  const asked = (params.students ?? '').split(',').map(Number).filter(Boolean);
  const [groupId, setGroup] = useState<number | null>(() => Number(params.group) || (groups.length === 1 && !params.booking ? groups[0]!.id : null));
  const old = useBooking(params.booking ?? '');
  const [length, setLength] = useState<{ topic?: number; ownWords?: boolean }>({});
  const enough = !!params.booking || groupId != null || asked.length > 0;
  const q = useBookingOptions({ group: groupId ?? undefined, students: asked, ...length, booking: params.booking }, enough);
  const colors = useColors();

  if (!enough)
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
          Whose student is it for?
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {groups.map((g) => (
            <Chip key={g.id} label={groupTitle(g)} onPress={() => setGroup(g.id)} />
          ))}
        </View>
      </ScrollView>
    );
  const error = q.error ?? (params.booking ? old.error : null);
  if (!q.data || (params.booking && !old.data))
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 14 }}>
        {error ? (
          <ErrorState title="Couldn’t load the free times" message={describeError(error)} onRetry={() => (void q.refetch(), void old.refetch())} retrying={q.isFetching} />
        ) : (
          <>
            <Skeleton height={56} radius={16} />
            <Skeleton height={44} radius={12} />
            <Skeleton height={140} radius={16} />
            <Skeleton height={90} radius={16} />
          </>
        )}
      </ScrollView>
    );
  return <Form key={groupId ?? 0} o={q.data} old={params.booking ? old.data : undefined} stale={q.isPlaceholderData} onLength={setLength} onAgain={() => void q.refetch()} onGroup={!params.group && !params.booking && asked.length === 0 && groups.length > 1 ? () => setGroup(null) : undefined} />;
}

function Form({ o, old, stale, onLength, onAgain, onGroup }: { o: BookingOptions; old?: Booking; /** The times are being read for another length. */ stale: boolean; onLength: (of: { topic?: number; ownWords?: boolean }) => void; onAgain: () => void; onGroup?: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const book = useBook();
  const change = useChangeBooking();
  const [ticked, setTicked] = useState<number[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [topicPick, setTopic] = useState<Topic>(null);
  const [allTopics, setAllTopics] = useState(false);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [slotPick, setSlot] = useState<Slot | null>(null);
  const [join, setJoin] = useState<JoinSlot | null>(null);
  const [note, setNote] = useState(old?.note ?? '');
  const [onlyMine, setOnlyMine] = useState(old?.only_mine ?? false);
  const [why, setWhy] = useState('');
  // The same press sent again (a lost connection) is the same booking; anything changed is a new one.
  const [last, setLast] = useState<{ key: string; what: string } | null>(null);

  const teacher = o.support_teacher;
  const first = teacher?.name.split(' ')[0] ?? 'Your support teacher';
  const ids = ticked ?? o.students.filter((s) => s.chosen).map((s) => s.id);
  const chosen = o.students.filter((s) => ids.includes(s.id));
  const rest = o.students.filter((s) => !ids.includes(s.id));
  const toggle = (id: number) => {
    haptics.selection();
    setTicked(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  };

  const topic: Topic = topicPick ?? (o.topic != null ? { id: o.topic } : null);
  // Own words booked before have an id as well, but only `recent` and the booking know them.
  const known: { id: number; name: string }[] = [...o.topics, ...o.recent, ...(old ? [old.topic] : [])];
  const named = topic && 'id' in topic ? known.find((t) => t.id === topic.id) : undefined;
  const topicName = topic ? ('text' in topic ? topic.text.trim() : (named?.name ?? '')) : '';
  const pickTopic = (t: Topic) => {
    haptics.selection();
    setTopic(t);
    setJoin(null);
    if (!t) return;
    const minutes = 'id' in t ? [...o.topics, ...o.recent].find((x) => x.id === t.id)?.minutes : o.own_words_minutes;
    // Another length has other free times.
    if (minutes && minutes !== o.minutes) onLength('id' in t ? { topic: t.id } : { ownWords: true });
  };

  // The one chosen, as it is now in the list; else the booking's own time while nothing is wrong with it; else the best.
  const best = ranked(o.slots, ids)[0] ?? null;
  const own = old && old.status === 'booked' && !old.problem ? (o.slots.find((s) => s.starts_at === old.starts_at) ?? ownSlot(old, o)) : undefined;
  const slots = own && !o.slots.includes(own) ? [...o.slots, own] : o.slots;
  const slot = (slotPick && (o.slots.find((s) => s.starts_at === slotPick.starts_at) ?? slotPick)) || own || best;
  const when = join ?? slot;
  const bad = when ? clashes(when, ids, o.students) : [];
  const maybe = when ? doubts(when, ids, o.students) : [];
  const joins = o.join.filter((j) => (topic && 'id' in topic ? j.topic.id === topic.id : j.same_topic) && j.places >= ids.length && busyOf(j, ids).length === 0).slice(0, 2);

  const kept = (old?.students ?? []).filter((s) => s.status === 'booked');
  const out = old?.status === 'booked' ? kept.filter((s) => !ids.includes(s.id)) : [];
  const topicBody = topic && 'text' in topic ? { topic_text: topicName, ...(o.subject == null && subject ? { subject } : {}) } : topic ? { topic_id: topic.id } : {};
  const sameTopic = !!old && !!topic && ('id' in topic ? topic.id === old.topic.id : topicName === old.topic.name);
  // One that was cancelled is booked again for the same students, unless others are ticked.
  const before = old?.status === 'booked' ? kept : (old?.students ?? []);
  const sameStudents = !!old && before.length === ids.length && before.every((s) => ids.includes(s.id));
  const nothing = !!old && old.status === 'booked' && !join && slot?.starts_at === old.starts_at && sameTopic && sameStudents && note.trim() === old.note && onlyMine === old.only_mine;
  const textBad = !!topic && 'text' in topic && (topicName.length < 3 || (o.subject == null && !subject));
  const ready = ids.length > 0 && !!when && !!topic && !textBad && bad.length === 0 && !stale && !nothing;

  const m = old ? change : book;
  const nearest = refusedWith(m.error).nearest ?? [];
  const go = () => {
    if (!when || !topic) return;
    const place = join ? { session_id: join.session_id } : { starts_at: when.starts_at };
    const done = (b: Booking) => {
      haptics.success();
      router.replace({ pathname: '/support-bookings/[id]', params: { id: b.id, done: old?.status === 'booked' ? 'changed' : 'booked' } });
    };
    const failed = () => {
      haptics.error();
      onAgain();
    };
    if (old) {
      const moved = !!join || when.starts_at !== old.starts_at || old.status !== 'booked';
      return change.mutate({ id: old.id, ...(moved ? place : {}), ...(sameTopic || join ? {} : topicBody), ...(sameStudents ? {} : { student_ids: ids }), ...(note.trim() === old.note ? {} : { note: note.trim() }), ...(join || onlyMine === old.only_mine ? {} : { only_mine: onlyMine }), ...(out.length > 0 && why.trim() ? { reason: why.trim() } : {}) }, { onSuccess: done, onError: failed });
    }
    const body = { student_ids: ids, ...place, ...(join ? {} : topicBody), note: note.trim(), only_mine: onlyMine };
    const what = JSON.stringify(body);
    const key = last?.what === what ? last.key : Crypto.randomUUID();
    setLast({ key, what });
    book.mutate({ key, ...body }, { onSuccess: done, onError: failed });
  };

  if (o.why_not && o.slots.length === 0 && joins.length === 0) {
    const w = whyNotWords(o.why_not, o.message, teacher?.name);
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <EmptyState icon={LifeBuoy} title={w.title} message={w.message} />
      </View>
    );
  }

  const proposed = [...o.recent.map((r): { key: string; name: string; t: Topic } => ({ key: String(r.id), name: r.name, t: { id: r.id } })), ...(named && !o.recent.some((r) => r.id === named.id) ? [{ key: String(named.id), name: named.name, t: { id: named.id } as Topic }] : [])];
  const isOn = (t: Topic) => !!topic && !!t && ('id' in t ? 'id' in topic && t.id === topic.id : 'text' in topic && topic.text === t.text);
  const topicLine = ids.length === 0 ? 'Choose a student.' : !topic || !topicName ? 'Choose a topic.' : !when ? 'Choose a time.' : `${firstNames(chosen)} · ${topicName} · ${schoolWhen(when.starts_at)} to ${schoolClock(Date.parse(when.ends_at))}`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 20 }}>
        {teacher && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Face id={teacher.id} name={teacher.name} photo={teacher.photo_url} size={44} />
            <View style={{ flex: 1 }}>
              <Text variant="headline" style={{ color: colors.ink }}>
                {old ? `Your booking with ${first}` : `With ${teacher.name}`}
              </Text>
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                {[teacher.headline, teacher.room ? roomText(teacher.room) : teacher.online ? 'Online' : ''].filter(Boolean).join(' · ') || 'Your support teacher'}
              </Text>
            </View>
          </View>
        )}

        <Part title="Who">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {chosen.map((s) => (
              <Chip key={s.id} label={s.name} selected onPress={() => toggle(s.id)} />
            ))}
            {(adding || ids.length === 0) && rest.map((s) => <Chip key={s.id} label={s.name} onPress={() => toggle(s.id)} />)}
          </View>
          {rest.length > 0 && ids.length > 0 && <Fold label={adding ? 'Only the chosen ones' : 'Add more students'} open={adding} onPress={() => setAdding(!adding)} />}
          {onGroup && <Fold label="Another group" onPress={onGroup} />}
          {out.length > 0 && <NoteInput label="Why they are left out" placeholder={`Why without ${firstNames(out)}? They read it (optional)`} value={why} onChangeText={setWhy} maxLength={300} />}
        </Part>

        <Part title="What about">
          <View accessibilityRole="radiogroup" accessibilityLabel="The topic" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(proposed.length > 0 && !allTopics ? proposed : o.topics.map((t) => ({ key: String(t.id), name: t.name, t: { id: t.id } as Topic }))).map((x) => (
              <Chip key={x.key} label={x.name} selected={isOn(x.t)} onPress={() => pickTopic(x.t)} />
            ))}
            {(allTopics || proposed.length === 0) && <Chip label="In my own words" selected={!!topic && 'text' in topic} onPress={() => pickTopic({ text: '' })} />}
          </View>
          {proposed.length > 0 && <Fold label={allTopics ? 'Fewer topics' : 'All topics'} open={allTopics} onPress={() => setAllTopics(!allTopics)} />}
          {topic && 'text' in topic && (allTopics || proposed.length === 0 || !proposed.some((x) => isOn(x.t))) && (
            <View style={{ gap: 8, paddingTop: fieldTopRoom }}>
              <TextField label="The topic, students see it" value={topic.text} onChangeText={(text) => setTopic({ text })} maxLength={80} on="bg" />
              {o.subject == null && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['math', 'english'] as const).map((s) => (
                    <Chip key={s} label={SUBJECT_LABEL[s]} selected={subject === s} onPress={() => setSubject(s)} />
                  ))}
                </View>
              )}
            </View>
          )}
        </Part>

        <Part title={`When · ${o.minutes} minutes`}>
          <View style={{ gap: 10, opacity: stale ? 0.5 : 1 }} pointerEvents={stale ? 'none' : 'auto'}>
            {slots.length > 0 ? (
              <SlotPicker
                slots={slots}
                ids={ids}
                value={join ? null : slot}
                onChange={(s) => {
                  setJoin(null);
                  setSlot(s);
                }}
              />
            ) : (
              <Text variant="subhead" style={{ color: colors.ink2 }}>
                {first} has no free time in the next two weeks, but there is a lesson with places.
              </Text>
            )}
            {bad.map((c) => (
              <View key={c.student.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text variant="footnote" accessibilityLiveRegion="polite" style={{ flex: 1, color: colors.ink2 }}>
                  {c.text}
                </Text>
                {ids.length > 1 && <Fold label={`Without ${c.student.name.split(' ')[0]}`} onPress={() => toggle(c.student.id)} />}
              </View>
            ))}
            {maybe.map((c) => (
              <Text key={c.student.id} variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.ink2 }}>
                {c.text}
              </Text>
            ))}
            {joins.map((j) => {
              const on = join?.session_id === j.session_id;
              return (
                <Pressable
                  key={j.session_id}
                  onPress={() => {
                    haptics.selection();
                    setJoin(on ? null : j);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : colors.surface, paddingHorizontal: 14, paddingVertical: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="subhead" weight="bold" style={{ color: on ? colors.accent : colors.ink }}>
                      Join a lesson {first} has planned
                    </Text>
                    <Text variant="footnote" style={{ color: colors.ink2 }}>
                      {schoolWhen(j.starts_at)} · {j.topic.name} · {j.places} of {j.places + j.taken} places free
                    </Text>
                  </View>
                  {on && <Icon as={Check} size={18} color={colors.accent} strokeWidth={2.6} />}
                </Pressable>
              );
            })}
          </View>
        </Part>

        <Part title={`A note for ${first}`}>
          <NoteInput label={`A note for ${first}`} placeholder="What to work on (optional)" value={note} onChangeText={setNote} maxLength={500} />
          <Text variant="footnote" style={{ color: colors.ink3 }}>
            Only {first} reads it. Students and parents don’t.
          </Text>
          {!join && (
            <View>
              <SwitchRow label="Only my students" value={onlyMine} onChange={setOnlyMine} />
              <Text variant="footnote" style={{ color: colors.ink3 }}>
                {onlyMine ? (old && old.others > 0 && !old.only_mine ? 'Nobody else can join any more. Those who are in it already stay.' : 'Nobody else can join this lesson.') : 'Others who need this topic can join while there are places.'}
              </Text>
            </View>
          )}
        </Part>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
        {m.isError && (
          <View style={{ gap: 8 }}>
            <Notice tone="warning" message={`${refusalWords(m.error)}${m.error instanceof ApiError && (m.error.code === 'network' || m.error.code === 'timeout') ? ' It won’t be booked twice.' : ''}`} />
            {nearest.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {nearest.map((s) => (
                  <Chip
                    key={s.starts_at}
                    label={schoolWhen(s.starts_at)}
                    onPress={() => {
                      setJoin(null);
                      setSlot(s);
                      m.reset();
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        )}
        <Text variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.ink2 }}>
          {nothing ? 'Nothing is changed yet.' : topicLine}
        </Text>
        <Button label={old ? (old.status === 'cancelled' ? 'Book it again' : 'Save the change') : 'Book'} icon={Check} onPress={go} loading={m.isPending} disabled={!ready} />
      </View>
    </View>
  );
}

/** A booking's own time when it isn't among the free ones (it joined a planned lesson). */
const ownSlot = (b: Booking, o: BookingOptions): Slot => ({ starts_at: b.starts_at, ends_at: b.ends_at, suits: true, busy: whoHas(o, b, true), maybe: whoHas(o, b, false) });
const whoHas = (o: BookingOptions, b: Booking, sure: boolean) => o.students.filter((s) => s.busy.some((x) => x.sure === sure && overlaps(x, b))).map((s) => s.id);

function Part({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ gap: 10 }}>
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Fold({ label, open, onPress }: { label: string; /** Without it: a plain action. */ open?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={open == null ? undefined : { expanded: open }} accessibilityLabel={label} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
      {open == null && label.startsWith('Without') && <Icon as={X} size={14} color={colors.accent} />}
      <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
        {label}
      </Text>
      {open != null && <Icon as={open ? ChevronUp : ChevronDown} size={16} color={colors.accent} />}
    </Pressable>
  );
}
