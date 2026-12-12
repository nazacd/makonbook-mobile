import { AlarmClock, CalendarOff, Check, ChevronRight, CircleCheck, Save, Users } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { points, useRatingSheet, useRemoveRating, useSaveRatings, uzs, type Criterion, type RatingInput, type RatingSheet, type SheetStudent } from '@/lib/api/rating';
import type { Profile } from '@/lib/api/types';
import { confirm } from '@/lib/confirm';
import { dayLetters, parseClassName, teacherTitle } from '@/lib/groups';
import { usePerson } from '@/lib/practice/hooks';
import { addDays, formatDate } from '@/lib/schedule';

import { allFive, ATTENDANCE, complete, EMPTY, keepDraft, keptDraft, meanOf, rowOf, same, scored, startDraft, SUGGEST, touched, type Draft, type Row } from './draft';
import { HalfStepper } from './Score';
import { StudentSheet } from './StudentSheet';

// "Rate a lesson" (the web's RateTab and Sheet): a group, the last week's days
// (lesson days marked, rated ones ticked), then the lesson: its students as a
// list that says who is rated, each opening the five scores in a sheet. A
// lesson is rated on a lesson day of the group, on that day until midnight
// unless the office allows longer; the sheet says so itself (`lesson`,
// `editable`, `closes_on`). Some lessons must be rated (`required`, the
// students `due`). Nothing is sent until Save, as on the web; what isn't saved
// yet is kept while the app runs (draft.ts), so leaving the screen loses nothing.

type Groups = Profile['groups'];
const titleOf = (g: Groups[number]) => teacherTitle(parseClassName(g.name, g.discipline));
/** A group by its own words; two with the same words are told apart by their time and days ("Foundation Math, 17:00 MWF"). */
function nameOf(g: Groups[number], groups: Groups): string {
  const title = titleOf(g);
  const slot = g.schedule[0];
  return slot && groups.some((x) => x.id !== g.id && titleOf(x) === title) ? `${title}, ${slot.begin_time} ${dayLetters(slot.weekdays)}` : title;
}

export function RateTab({ groups, top }: { groups: Groups; /** What stands above every tab: the words and the tabs themselves. */ top: ReactNode }) {
  const colors = useColors();
  const person = usePerson();
  // The lesson left with scores not saved opens again; otherwise the first group's latest lesson day.
  const [group, setGroup] = useState(() => {
    const k = keptDraft(person);
    return k && groups.some((g) => g.id === k.group) ? k.group : groups[0]!.id;
  });
  const [date, setDate] = useState<string | null>(() => {
    const k = keptDraft(person);
    return k && groups.some((g) => g.id === k.group) ? k.date : null;
  });
  // Whether the lesson on screen has scores not saved: the lesson says (an effect of its own), the handlers below read it.
  const unsaved = useRef(keptDraft(person) != null);
  const noteUnsaved = (dirty: boolean) => {
    unsaved.current = dirty;
  };
  // Today's sheet says which days can be rated; without a day chosen, the latest lesson day opens.
  const todays = useRatingSheet(group, null);
  const frame = todays.data;
  const day = date ?? frame?.lesson_days[frame.lesson_days.length - 1] ?? frame?.date ?? null;
  const sheet = useRatingSheet(day ? group : null, day);
  const leave = (go: () => void) => {
    const drop = () => {
      unsaved.current = false;
      keepDraft(null);
      go();
    };
    if (!unsaved.current) return drop();
    confirm({ title: 'Leave this lesson?', message: 'The scores you haven’t saved will be lost.', confirm: 'Leave', cancel: 'Stay', destructive: true, onConfirm: drop });
  };
  const rated = new Map((sheet.data ?? frame)?.rated_days.map((d) => [d.date, d.students]) ?? []);
  const days: string[] = [];
  if (frame) for (let d = frame.window.from; d <= frame.window.to; d = addDays(d, 1)) days.push(d);
  const refreshing = todays.isRefetching || sheet.isRefetching;
  const refresh = () => {
    void todays.refetch();
    if (day) void sheet.refetch();
  };

  const head = (
    <View style={{ gap: 14 }}>
      {top}
      {groups.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} accessibilityRole="radiogroup" accessibilityLabel="Group">
          {groups.map((g) => (
            <Chip
              key={g.id}
              label={nameOf(g, groups)}
              selected={g.id === group}
              onPress={() => {
                if (g.id === group) return;
                leave(() => {
                  setGroup(g.id);
                  setDate(null);
                });
              }}
            />
          ))}
        </ScrollView>
      ) : (
        <Text variant="headline" style={{ color: colors.ink }}>
          {nameOf(groups[0]!, groups)}
        </Text>
      )}
      {frame && day && <DayStrip frame={frame} days={days} day={day} rated={rated} onPick={(d) => d !== day && leave(() => setDate(d))} />}
    </View>
  );

  const d = sheet.data;
  if (d && d.students.length > 0 && (d.editable || d.students.some((s) => s.rating))) {
    return <Lesson key={`${group}:${d.date}`} group={group} sheet={d} person={person} head={head} onUnsaved={noteUnsaved} refreshing={refreshing} onRefresh={refresh} />;
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      {head}
      {todays.isError && !frame ? (
        <ErrorState title="The lesson didn’t load" message={describeError(todays.error)} onRetry={() => void todays.refetch()} retrying={todays.isFetching} />
      ) : sheet.isError && !d ? (
        <ErrorState title="The lesson didn’t load" message={describeError(sheet.error)} onRetry={() => void sheet.refetch()} retrying={sheet.isFetching} />
      ) : !d ? (
        <View style={{ gap: 10 }}>
          {!frame && <Skeleton height={66} radius={12} />}
          <Skeleton height={56} radius={12} />
          <Skeleton height={320} radius={16} />
        </View>
      ) : d.students.length === 0 ? (
        <EmptyState icon={Users} title="Nobody in this group yet" message="Students appear here once they are enrolled in it." />
      ) : d.lesson ? (
        <EmptyState icon={AlarmClock} title="This lesson wasn’t rated" message={`It could be rated until the end of ${formatDate(d.closes_on)}.${d.required ? ' It was one that had to be: see Missed.' : ''}`} />
      ) : (
        <EmptyState icon={CalendarOff} title={`No lesson on ${formatDate(d.date)}`} message="Ratings are given on the group’s lesson days. For an extra lesson, ask the office to add the day." />
      )}
    </ScrollView>
  );
}

// The days ----------------------------------------------------------------------

const CELL = 78;
const GAP = 6;

/** The last week's days in a row that scrolls sideways, the chosen one brought into view. */
function DayStrip({ frame, days, day, rated, onPick }: { frame: RatingSheet; days: string[]; day: string; rated: Map<string, number>; onPick: (day: string) => void }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const ref = useRef<ScrollView>(null);
  const index = days.indexOf(day) < 0 ? days.length - 1 : days.indexOf(day);
  const x = Math.max(0, 16 + index * (CELL + GAP) - (width - CELL) / 2);
  const [start] = useState(() => ({ x, y: 0 }));
  useEffect(() => {
    ref.current?.scrollTo({ x, animated: true });
  }, [x]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentOffset={start} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: GAP, paddingHorizontal: 16 }} accessibilityRole="radiogroup" accessibilityLabel="The lesson’s day">
      {days.map((d) => {
        const on = d === day;
        const lesson = frame.lesson_days.includes(d);
        const n = rated.get(d);
        const due = d === frame.date && frame.editable && frame.required ? frame.students.filter((s) => s.due && !s.rating).length : 0;
        const ink = on ? colors.accent : lesson ? colors.ink : colors.ink3;
        return (
          <Pressable
            key={d}
            onPress={() => onPick(d)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${formatDate(d)}${lesson ? ', a lesson day' : ''}${n ? `, ${n} rated` : ''}${due ? `, ${due} due today` : ''}`}
            style={{ width: CELL, height: 68, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.accentTint : lesson ? colors.surface : colors.surface2 }}>
            <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.4, color: ink }}>
              {(d === frame.window.to ? 'Today' : formatDate(d).slice(0, 3)).toUpperCase()}
            </Text>
            <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 16, lineHeight: 22, color: ink, fontVariant: ['tabular-nums'] }}>
              {formatDate(d).slice(5)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 15 }}>
              {!due && !!n && <Icon as={Check} size={11} strokeWidth={3} color={ink} />}
              <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 14, color: due && !on ? colors.watch : ink }}>
                {due ? `${due} due` : n ? `${n} rated` : lesson ? 'Lesson' : ''}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// One lesson -----------------------------------------------------------------------

function Lesson({ group, sheet, person, head, onUnsaved, refreshing, onRefresh }: { group: number; sheet: RatingSheet; person: string; head: ReactNode; onUnsaved: (dirty: boolean) => void; refreshing: boolean; onRefresh: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const save = useSaveRatings(group, sheet.date);
  const remove = useRemoveRating(group, sheet.date);
  const [draft, setDraft] = useState<Draft>(() => startDraft(sheet, person, group));
  const [fill, setFill] = useState(8);
  const [saved, setSaved] = useState(0);
  /** The student whose scores are open in the sheet. */
  const [at, setAt] = useState<number | null>(null);

  const rowAt = (s: SheetStudent): Row => draft[s.client_id] ?? EMPTY;
  const changed = sheet.students.filter((s) => !same(rowAt(s), rowOf(s)));
  const ready = changed.filter((s) => complete(rowAt(s)));
  const partial = sheet.students.filter((s) => touched(rowAt(s)) && !complete(rowAt(s)));
  const blank = sheet.students.filter((s) => !touched(rowAt(s)));
  const dueLeft = sheet.required ? sheet.students.filter((s) => s.due && !s.rating).length : 0;
  const until = sheet.closes_on === sheet.date ? 'today, before midnight' : `by the end of ${formatDate(sheet.closes_on)}`;

  // What isn't saved yet is told to the tab (it asks before another lesson opens) and kept for when the screen is left.
  const dirty = changed.length > 0;
  useEffect(() => {
    onUnsaved(dirty);
    keepDraft(dirty ? { owner: person, group, date: sheet.date, draft } : null);
  }, [dirty, draft, group, onUnsaved, person, sheet.date]);

  const update = (change: (d: Draft) => Draft) => {
    setDraft(change);
    setSaved(0);
  };
  /** One score; a row's first score also takes the attendance the app suggests. */
  const set = (s: SheetStudent, key: Criterion, value: number) =>
    update((d) => {
      const row = { ...(d[s.client_id] ?? EMPTY), [key]: value };
      if (key !== 'attendance' && row.attendance == null && s.attendance) row.attendance = SUGGEST[s.attendance] ?? null;
      return { ...d, [s.client_id]: row };
    });
  const send = () => {
    const body: RatingInput[] = ready.map((s) => {
      const r = rowAt(s);
      return { client_id: s.client_id, homework: r.homework!, progress: r.progress!, activity: r.activity!, attendance: r.attendance!, behavior: r.behavior!, comment: r.comment.trim() };
    });
    save.mutate(body, {
      onSuccess: (fresh) => {
        haptics.success();
        // What was sent now equals the server's; rows still being filled keep what was tapped.
        setDraft((d) => {
          const next: Draft = { ...d };
          for (const s of fresh.students) if (body.some((b) => b.client_id === s.client_id)) next[s.client_id] = rowOf(s);
          return next;
        });
        setSaved(body.length);
      },
      onError: () => haptics.error(),
    });
  };
  const takeBack = (s: SheetStudent) =>
    confirm({
      title: `Take back ${s.first_name}’s rating?`,
      message: `The rating for ${formatDate(sheet.date)} is removed. You can rate the lesson again.`,
      confirm: 'Take back',
      destructive: true,
      onConfirm: () => remove.mutate(s.client_id, { onSuccess: () => update((d) => ({ ...d, [s.client_id]: EMPTY })), onError: () => haptics.error() }),
    });

  const ratedCount = sheet.students.filter((s) => s.rating).length;
  // What the footer says, in the web's order: a refusal, rows half filled, just saved, something to save, nothing yet.
  const status =
    save.isError || remove.isError
      ? { text: describeError(save.error ?? remove.error), color: colors.bad, strong: true }
      : partial.length > 0
        ? { text: `${partial.length} ${partial.length === 1 ? 'student needs' : 'students need'} all five scores before saving.`, color: colors.ink2, strong: false }
        : saved > 0 && ready.length === 0
          ? { text: `Saved ${saved} ${saved === 1 ? 'rating' : 'ratings'}. New ones were sent to the students.`, color: colors.good, strong: true }
          : { text: ready.length > 0 ? 'Not saved yet.' : 'Scores are saved together, when you tap Save.', color: colors.ink2, strong: false };
  const top = (
    <View style={{ gap: 12, marginBottom: 12 }}>
      {head}
      <View>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
          {formatDate(sheet.date)}
        </Text>
        <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
          {ratedCount} of {sheet.students.length} rated. Each score is 0 to 10, in halves.
        </Text>
      </View>
      {!sheet.editable ? (
        <Notice tone="info" message={sheet.lesson ? `This lesson closed at the end of ${formatDate(sheet.closes_on)}: its ratings can be read but no longer changed.` : 'The group has no lesson on this day: these ratings can only be read.'} />
      ) : sheet.required ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: dueLeft > 0 ? colors.watchTint : colors.goodTint }}>
          <View style={{ marginTop: 1 }}>
            <Icon as={dueLeft > 0 ? AlarmClock : CircleCheck} size={17} color={dueLeft > 0 ? colors.watch : colors.good} />
          </View>
          <Text variant="footnote" weight="semiBold" style={{ flex: 1, color: dueLeft > 0 ? colors.watch : colors.good }}>
            {dueLeft > 0
              ? `This lesson must be rated ${until}. ${dueLeft} ${dueLeft === 1 ? 'student is' : 'students are'} still to rate; each one left is a fine of ${uzs(sheet.rules.fine_uzs)}.`
              : `Everyone due is rated. You can still change the scores ${until}.`}
          </Text>
        </View>
      ) : (
        <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
          Open {until}.
        </Text>
      )}
      {sheet.editable && blank.length > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text variant="footnote" style={{ flex: 1, color: colors.ink2 }}>
            Fill the {blank.length === sheet.students.length ? '' : `${blank.length} `}empty with
          </Text>
          <HalfStepper value={fill} onChange={setFill} label="The score to fill with" />
          <Pressable
            onPress={() => update((d) => blank.reduce((next, s) => allFive(s, fill, next), d))}
            accessibilityRole="button"
            accessibilityLabel={`Fill the ${blank.length} empty with ${points(fill)}`}
            style={({ pressed }) => ({ height: 46, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              Fill
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  const open = at != null ? sheet.students[at] : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={sheet.students}
        keyExtractor={(s) => String(s.client_id)}
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}
        ListHeaderComponent={top}
        renderItem={({ item, index }) => <StudentRow s={item} row={rowAt(item)} editable={sheet.editable} first={index === 0} last={index === sheet.students.length - 1} onPress={() => setAt(index)} />}
      />
      {sheet.editable && (
        <View style={{ gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface }}>
          <Text variant="footnote" weight={status.strong ? 'semiBold' : 'medium'} accessibilityLiveRegion="polite" style={{ color: status.color }}>
            {status.text}
          </Text>
          <Button label={ready.length > 0 ? `Save ${ready.length} ${ready.length === 1 ? 'rating' : 'ratings'}` : 'Save'} icon={Save} onPress={send} disabled={ready.length === 0} loading={save.isPending} />
        </View>
      )}
      {at != null && open && (
        <StudentSheet
          sheet={sheet}
          index={at}
          row={rowAt(open)}
          removing={remove.isPending}
          onIndex={setAt}
          onClose={() => setAt(null)}
          onScore={set}
          onAll={(s, v) => update((d) => allFive(s, v, d))}
          onComment={(s, text) => update((d) => ({ ...d, [s.client_id]: { ...(d[s.client_id] ?? EMPTY), comment: text } }))}
          onClear={(s) => update((d) => ({ ...d, [s.client_id]: { ...EMPTY, comment: (d[s.client_id] ?? EMPTY).comment } }))}
          onTakeBack={takeBack}
        />
      )}
    </View>
  );
}

/** A student of the lesson in the list: who, how they stand (rated, due, the app's attendance, scores not saved), their month, and the mean of the scores so far. */
function StudentRow({ s, row, editable, first, last, onPress }: { s: SheetStudent; row: Row; editable: boolean; first: boolean; last: boolean; onPress: () => void }) {
  const colors = useColors();
  const mean = meanOf(row);
  const isChanged = !same(row, rowOf(s));
  const isRated = !!s.rating && !isChanged;
  const att = s.attendance ? ATTENDANCE[s.attendance] : null;
  const isPartial = touched(row) && !complete(row);
  const month = s.month.rating != null ? `Month ${points(s.month.rating)} from ${s.month.ratings} ${s.month.ratings === 1 ? 'rating' : 'ratings'}` : 'No ratings this month';
  const state = isRated ? 'Rated' : isPartial ? `${scored(row)} of 5 scores` : isChanged ? 'Not saved' : s.due && !s.rating ? (editable ? 'Due' : 'Missed') : 'Not rated';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${s.last_name} ${s.first_name}. ${state}${att ? `, ${att.label.toLowerCase()}` : ''}${mean != null ? `, mean ${points(mean)}` : ''}. ${month}`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 64,
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: pressed ? colors.surface2 : colors.surface,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.line,
        borderTopLeftRadius: first ? 16 : 0,
        borderTopRightRadius: first ? 16 : 0,
        borderBottomLeftRadius: last ? 16 : 0,
        borderBottomRightRadius: last ? 16 : 0,
      })}>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink, flexShrink: 1 }}>
            {s.last_name} {s.first_name}
          </Text>
          {isRated && <Icon as={Check} size={15} strokeWidth={3} color={colors.good} />}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 4 }}>
          {s.due && !s.rating && <Chip label={editable ? 'Due' : 'Missed'} tone={editable ? 'watch' : 'bad'} />}
          {att && <Chip label={att.label} tone={att.tone} />}
          {isPartial ? <Chip label={`${scored(row)} of 5`} tone="watch" /> : isChanged && <Chip label="Not saved" tone="primary" />}
          <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
            {month}
          </Text>
        </View>
      </View>
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 20, lineHeight: 26, minWidth: 36, textAlign: 'right', color: mean == null ? colors.ink3 : colors.ink, fontVariant: ['tabular-nums'] }}>
        {mean == null ? '–' : points(mean)}
      </Text>
      <Icon as={ChevronRight} size={18} color={colors.ink3} />
    </Pressable>
  );
}
