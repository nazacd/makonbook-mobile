import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, DoorOpen, Users, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { ConnectionLine } from '@/components/ConnectionLine';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { HomeHeader } from '@/components/home/HomeHeader';
import { BookingToday } from '@/components/bookings/BookingToday';
import { ChecksToday } from '@/components/homework/CheckRow';
import { useTabBottomPadding, useTabTopPadding } from '@/components/shell/AppTabs';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { WeekToday } from '@/components/rating/week/WeekToday';
import { HomeworkToday } from '@/components/sets/HomeworkToday';
import { SupportToday } from '@/components/support/teacher/Today';
import { Text } from '@/components/Text';
import { PushOffer } from '@/components/push/PushOffer';
import { GroupFlowCard } from '@/components/foundation/teacher/Flow';
import { useColors, type Hue, type Palette } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { useOpenSession, useTeacherLessons } from '@/lib/api/attendance';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useFoundationToday } from '@/lib/api/foundation';
import { useReloadDay } from '@/lib/api/homework';
import { useReloadHomework } from '@/lib/api/sets';
import { useReloadWeek } from '@/lib/api/week';
import { useReloadPlanner } from '@/lib/api/support';
import { supportOnly } from '@/lib/api/queries';
import type { Profile, TeacherLesson } from '@/lib/api/types';
import { useNow } from '@/lib/clock';
import { parseClassName, roomNumber, teacherTitle } from '@/lib/groups';
import { addDays, formatDate, schoolClock, schoolDate } from '@/lib/schedule';

/** The offer to switch notifications on, in a teacher's words. */
const TEACHER_PUSH = { title: 'Turn on notifications', body: 'Know at once about ratings still due, re-check requests and support requests.', allow: 'Turn on', notNow: 'Not now' };
const SUPPORT_PUSH = { ...TEACHER_PUSH, body: 'Know at once when a student asks you for a support lesson.' };


// The server keeps lesson days from 7 days back to 14 ahead.
const MIN_OFFSET = -7;
const MAX_OFFSET = 14;
const OPENS_BEFORE_MS = 15 * 60_000;
const RAIL = 56; // width of the time column

type Phase = 'open' | 'finished' | 'disabled' | 'upcoming' | 'startable' | 'missed';

function phaseOf(lesson: TeacherLesson, now: number): Phase {
  if (lesson.session) return lesson.session.status;
  if (!lesson.attendance_enabled) return 'disabled';
  const start = Date.parse(lesson.starts_at);
  if (now < start - OPENS_BEFORE_MS) return 'upcoming';
  if (now <= Date.parse(lesson.ends_at)) return 'startable';
  return 'missed';
}

function relativeDay(offset: number): string | null {
  if (offset === 0) return 'Today';
  if (offset === -1) return 'Yesterday';
  if (offset === 1) return 'Tomorrow';
  return null;
}

// The teacher's home: the day as a timeline, each lesson a stop on the rail.
// Today, a group of the Foundation course also shows its place in the course
// under its lesson, with the flow's actions (components/foundation/teacher).
export function TeacherToday({ profile }: { profile: Profile }) {
  const colors = useColors();
  const now = useNow();
  // An account the office made for a support teacher: HolliHop has no lessons of theirs, the checks and the support lessons are the day.
  const own = supportOnly(profile);
  const [offset, setOffset] = useState(0);
  const [startError, setStartError] = useState<{ groupId: number; message: string } | null>(null);
  const date = addDays(schoolDate(now), offset);
  const lessons = useTeacherLessons(date, offset === 0);
  const open = useOpenSession();
  const reloadChecks = useReloadDay();
  const reloadPlanner = useReloadPlanner();
  const reloadWeek = useReloadWeek();
  const reloadHomework = useReloadHomework();
  const relative = relativeDay(offset);
  // The course's groups with a lesson today (404 while the course is off: none).
  const course = useFoundationToday(offset === 0);
  const courseGroups = new Set(offset === 0 ? (course.data?.groups ?? []).map((g) => g.group.id) : []);

  function start(lesson: TeacherLesson) {
    setStartError(null);
    open.mutate(
      { group_id: lesson.group_id, date },
      {
        onSuccess: (s) => router.push({ pathname: '/attendance/[id]', params: { id: s.id } }),
        onError: (e) => {
          haptics.error();
          // A 404 here means the lesson isn't this teacher's in HolliHop.
          const notMine = e instanceof ApiError && e.code === 'not_found';
          setStartError({
            groupId: lesson.group_id,
            message: notMine ? 'This lesson isn’t on your schedule in HolliHop. If you are substituting, ask the office to add you.' : describeError(e),
          });
        },
      },
    );
  }

  const list = lessons.data?.lessons ?? [];
  // "Now" sits before the first lesson that hasn't ended, on today only.
  const nowIndex = offset === 0 ? list.findIndex((l) => Date.parse(l.ends_at) > now) : -1;
  const inProgress = nowIndex >= 0 && Date.parse(list[nowIndex].starts_at) <= now;
  const padBottom = useTabBottomPadding(48);
  const padTop = useTabTopPadding(8);

  return (
    <ScrollView
      className="flex-1 bg-brand"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: padTop, paddingBottom: padBottom, paddingHorizontal: 16, gap: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={lessons.isRefetching}
          onRefresh={() => {
            void lessons.refetch();
            if (profile.support) reloadChecks();
            if (own || profile.support) reloadPlanner();
            reloadWeek();
            reloadHomework();
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <HomeHeader profile={profile} screen="Today" />
      <PushOffer words={own ? SUPPORT_PUSH : TEACHER_PUSH} />

      <ConnectionLine />

      <View className="gap-1">
        <Text variant="largeTitle" style={{ color: colors.title }} accessibilityRole="header">
          {relative ?? formatDate(date)}
        </Text>
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="subhead" style={{ color: colors.ink2, flexShrink: 1 }}>
            {relative ? formatDate(date) : ''}
          </Text>
          {!own && (
            <View className="flex-row items-center gap-1">
              <DayButton icon={ChevronLeft} hint="Previous day" disabled={offset <= MIN_OFFSET} onPress={() => setOffset(offset - 1)} />
              {offset !== 0 && <DayButton label="Today" hint="Back to today" onPress={() => setOffset(0)} />}
              <DayButton icon={ChevronRight} hint="Next day" disabled={offset >= MAX_OFFSET} onPress={() => setOffset(offset + 1)} />
            </View>
          )}
        </View>
      </View>

      {/* A support teacher's checks of the day come first: they open 15 minutes before a lesson. */}
      {offset === 0 && (profile.support || own) && <ChecksToday always={own} />}
      {own ? <SupportToday /> : offset === 0 && profile.support && <SupportToday quiet />}
      {offset === 0 && !own && <BookingToday />}
      {offset === 0 && !own && <WeekToday />}
      {offset === 0 && !own && <HomeworkToday />}

      {own ? null : lessons.isPending ? (
        <View className="gap-6">
          {[0, 1, 2].map((i) => (
            <View key={i} className="flex-row gap-4">
              <Skeleton width={RAIL - 12} height={20} />
              <View className="flex-1 gap-2">
                <Skeleton width="70%" height={20} />
                <Skeleton width="45%" />
              </View>
            </View>
          ))}
        </View>
      ) : lessons.isError ? (
        <ErrorState title="Couldn’t load your lessons" message={describeError(lessons.error)} onRetry={() => lessons.refetch()} retrying={lessons.isFetching} />
      ) : list.length === 0 ? (
        <EmptyState picture="emptyClasses" title="No lessons" message="Nothing on your HolliHop schedule for this day." />
      ) : (
        <View>
          {list.map((lesson, i) => (
            <View key={lesson.group_id}>
              {i === nowIndex && !inProgress && <NowMarker now={now} railAbove={i > 0} />}
              <Stop
                lesson={lesson}
                phase={phaseOf(lesson, now)}
                last={i === list.length - 1}
                starting={open.isPending && open.variables?.group_id === lesson.group_id}
                error={startError?.groupId === lesson.group_id ? startError.message : null}
                onStart={() => start(lesson)}
                course={courseGroups.has(lesson.group_id)}
              />
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function DayButton({ icon, label, hint, disabled, onPress }: { icon?: LucideIcon; label?: string; hint: string; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={hint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({
        minWidth: 44,
        height: 44,
        paddingHorizontal: label ? 14 : 0,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.line : colors.surface2,
        opacity: disabled ? 0.35 : 1,
      })}>
      {icon ? (
        <Icon as={icon} size={20} color={colors.ink} strokeWidth={2} />
      ) : (
        <Text variant="subhead" weight="semiBold" maxFontSizeMultiplier={1.3} style={{ color: colors.ink }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// Where now falls between two lessons: the time in the time column, a dot
// on the rail (centred like the lessons' dots, the rail running through it),
// and a line to the edge.
function NowMarker({ now, railAbove }: { now: number; railAbove: boolean }) {
  const colors = useColors();
  return (
    <View className="flex-row items-center" style={{ height: 32 }} accessible accessibilityLabel={`Now, ${schoolClock(now)}`}>
      <Text variant="caption" weight="bold" style={{ width: RAIL, color: colors.accent, fontVariant: ['tabular-nums'] }}>
        {schoolClock(now)}
      </Text>
      <View style={{ width: 20, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', top: railAbove ? 0 : 16, bottom: 0, width: 1.5, backgroundColor: colors.line }} />
        <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.accent }} />
      </View>
      <View style={{ flex: 1, height: 1.5, marginLeft: -5, backgroundColor: colors.accent, opacity: 0.6 }} />
    </View>
  );
}

const DOT: Record<Phase, keyof Palette> = {
  open: 'accent',
  startable: 'accent',
  finished: 'fillGood',
  missed: 'fillWatch',
  upcoming: 'lineStrong',
  disabled: 'lineStrong',
};

function Stop({
  lesson,
  phase,
  last,
  starting,
  error,
  onStart,
  course,
}: {
  lesson: TeacherLesson;
  phase: Phase;
  last: boolean;
  starting: boolean;
  error: string | null;
  onStart: () => void;
  /** A group of the course with a lesson today: its place and the flow's actions under the card. */
  course: boolean;
}) {
  const colors = useColors();
  const name = parseClassName(lesson.group_name, lesson.discipline);
  const title = teacherTitle(name);
  const hue: Hue | undefined = name.subject === 'Math' ? 'math' : name.subject === 'English' ? 'english' : undefined;
  const openSession = () => lesson.session && router.push({ pathname: '/attendance/[id]', params: { id: lesson.session.id } });
  const status: Partial<Record<Phase, { text: string; tone: ChipTone }>> = {
    open: { text: 'In progress', tone: 'primary' },
    finished: { text: 'Done', tone: 'good' },
    missed: { text: 'Not taken', tone: 'watch' },
    upcoming: { text: `Opens at ${schoolClock(Date.parse(lesson.starts_at) - OPENS_BEFORE_MS)}`, tone: 'neutral' },
    disabled: { text: 'No attendance in the app', tone: 'neutral' },
  };
  const s = status[phase];
  const students = `${lesson.students} ${lesson.students === 1 ? 'student' : 'students'}`;
  const room = lesson.classroom ? `Room ${roomNumber(lesson.classroom)}` : null;

  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: RAIL, paddingTop: 14 }}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.ink, fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
          {lesson.begin_time}
        </Text>
        <Text variant="caption" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
          {lesson.end_time}
        </Text>
      </View>
      {/* The rail: a dot coloured by the lesson's state, joined to the next stop. */}
      <View style={{ width: 20, alignItems: 'center' }}>
        <View style={{ width: 11, height: 11, borderRadius: 6, marginTop: 20, backgroundColor: colors[DOT[phase]] }} />
        {!last && <View style={{ flex: 1, width: 1.5, backgroundColor: colors.line, marginTop: 4 }} />}
      </View>
      <View style={{ flex: 1, paddingLeft: 8, paddingBottom: last ? 0 : 14 }}>
        <Card
          tint={hue}
          padding={14}
          // A finished lesson opens its marks; the others act through their button.
          onPress={phase === 'finished' ? openSession : undefined}
          accessibilityLabel={`${lesson.begin_time} to ${lesson.end_time}, ${title}, ${students}${room ? `, ${room}` : ''}. ${s?.text ?? ''}${phase === 'finished' ? '. Shows the marks; you can correct them for 24 hours' : ''}`}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Text variant="title3" style={{ flex: 1, color: colors.ink }}>
              {title}
            </Text>
            {phase === 'finished' && (
              <View style={{ paddingTop: 3 }}>
                <Icon as={ChevronRight} size={18} color={colors.ink3} />
              </View>
            )}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6, marginTop: 6 }}>
            <Meta icon={Users} text={String(lesson.students)} label={students} />
            {room && <Meta icon={DoorOpen} text={roomNumber(lesson.classroom!)} label={room} />}
            {s && <Chip label={s.text} tone={s.tone} />}
          </View>
          {phase === 'startable' && <Button label="Start attendance" onPress={onStart} loading={starting} style={{ marginTop: 12 }} />}
          {phase === 'open' && <Button label="Continue attendance" onPress={openSession} style={{ marginTop: 12 }} />}
          {error && (
            <View style={{ marginTop: 10 }}>
              <Notice tone="error" title="Couldn’t start attendance" message={error} />
            </View>
          )}
        </Card>
        {/* Outside the card: its own buttons stay reachable to screen readers (a card that opens is one element). */}
        {course && (
          <View style={{ marginTop: 8 }}>
            <GroupFlowCard groupId={lesson.group_id} compact />
          </View>
        )}
      </View>
    </View>
  );
}

function Meta({ icon, text, label }: { icon: LucideIcon; text: string; label: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={label}>
      <Icon as={icon} size={15} color={colors.ink3} />
      <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  );
}
