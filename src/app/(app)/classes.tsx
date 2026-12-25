import { router } from 'expo-router';
import { ArrowRight, Clock, DoorOpen, User, type LucideIcon } from 'lucide-react-native';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ConnectionLine } from '@/components/ConnectionLine';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { EmptyState } from '@/components/States';
import { DateLeaf, roomText, sittingWhen, untilText } from '@/components/termExams/parts';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useMyAttendance } from '@/lib/api/attendance';
import { useMyHomeworkMarks, type HomeworkMyMark } from '@/lib/api/homework';
import { useMe } from '@/lib/api/queries';
import { bookedBy, useSupport, type SupportRequest } from '@/lib/api/support';
import type { Group, GroupAttendance } from '@/lib/api/types';
import { useNow } from '@/lib/clock';
import { daysSpoken, normalCase, parseClassName, roomNumber } from '@/lib/groups';
import { formatWeekdays } from '@/lib/schedule';

// The student's classes (from "Next class" on Home): each group as a card in
// its subject's colour, with who teaches it, when and where, and how
// attendance stands, which opens the lessons one by one; under it the homework
// checks of its lessons, quietly. A support lesson a teacher booked for the
// student stands above them.
export default function ClassesScreen() {
  const colors = useColors();
  const me = useMe();
  const groups = me.data?.groups ?? [];
  const attendance = useMyAttendance(groups.length > 0);
  // The support teacher's homework checks: nothing of it with an API that has none.
  const homework = useMyHomeworkMarks(groups.length > 0);
  // Support lessons a teacher booked for them: beside the classes, since they didn't ask for them themselves.
  const support = useSupport(groups.length > 0 && me.data?.kind === 'student');
  const now = useNow();
  const booked = (support.data?.requests ?? []).filter((r) => r.status === 'booked' && bookedBy(r) && r.session && Date.parse(r.session.ends_at) > now).sort((a, b) => a.session!.starts_at.localeCompare(b.session!.starts_at));
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={
        <RefreshControl
          refreshing={me.isRefetching || attendance.isRefetching}
          onRefresh={() => {
            me.refetch();
            attendance.refetch();
            void homework.refetch();
            void support.refetch();
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <ConnectionLine />
      {booked.map((r) => (
        <SupportBooked key={r.id} r={r} now={now} />
      ))}
      {groups.length === 0 ? (
        <View style={{ paddingTop: 32 }}>
          <EmptyState picture="emptyClasses" title="No classes yet" message="When the office adds you to a group, it shows up here with its schedule." />
        </View>
      ) : (
        groups.map((group) => <ClassCard key={group.id} group={group} attendance={attendance.data?.groups.find((g) => g.group_id === group.id)} homework={homework.data?.marks.filter((m) => m.group.id === group.id) ?? []} />)
      )}
    </ScrollView>
  );
}

/** A support lesson somebody booked for the student: when, where, with whom and by whom; everything else is a press away. */
function SupportBooked({ r, now }: { r: SupportRequest; now: number }) {
  const colors = useColors();
  const s = r.session!;
  return (
    <Card padding={14} onPress={() => router.push('/support')} accessibilityLabel={`Support lesson: ${r.topic.name}, ${sittingWhen(s.starts_at, s.ends_at)}, with ${r.teacher.name}. Booked by ${bookedBy(r)!.name}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <DateLeaf iso={s.starts_at} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            Support lesson: {r.topic.name}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {[untilText(s.starts_at, now).startsWith('In') ? sittingWhen(s.starts_at, s.ends_at) : untilText(s.starts_at, now), s.room && roomText(s.room), `with ${r.teacher.name}`].filter(Boolean).join(' · ')}
          </Text>
          <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
            Booked by {bookedBy(r)!.name}
          </Text>
        </View>
        <Icon as={ArrowRight} size={16} color={colors.ink3} />
      </View>
    </Card>
  );
}

function ClassCard({ group, attendance, homework }: { group: Group; attendance?: GroupAttendance; homework: HomeworkMyMark[] }) {
  const colors = useColors();
  const name = parseClassName(group.name, group.discipline);
  const hue = name.subject === 'Math' ? 'math' : name.subject === 'English' ? 'english' : 'orange';
  const teacher = name.teacher ?? (group.schedule[0]?.teachers[0] ? normalCase(group.schedule[0].teachers[0]) : null);
  // One line per distinct time; rooms listed once.
  const times = [...new Map(group.schedule.map((s) => [`${s.begin_time}|${s.weekdays.join()}`, s])).values()];
  const rooms = [...new Set(group.schedule.map((s) => s.classroom).filter(Boolean).map(roomNumber))];
  const s = attendance?.summary;
  const rate = s && s.lessons > 0 ? (s.present + s.late) / s.lessons : null;
  return (
    <Card tint={hue} padding={0}>
      <View style={{ padding: 18, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="title2" accessibilityRole="header" style={{ color: colors.ink, flexShrink: 1 }}>
            {name.title}
          </Text>
          {name.isPrivate && <Chip label="1:1" />}
        </View>
        <View style={{ gap: 6 }}>
          {teacher && <Line icon={User} text={teacher} />}
          {times.map((slot, i) => (
            <Line key={i} icon={Clock} text={`${slot.begin_time}–${slot.end_time} · ${formatWeekdays(slot.weekdays)}`} label={`${slot.begin_time} to ${slot.end_time}, ${daysSpoken(slot.weekdays)}`} />
          ))}
          {rooms.length > 0 && <Line icon={DoorOpen} text={`Room ${rooms.join(', ')}`} />}
        </View>
      </View>
      {/* Attendance sits on the card it belongs to, one tap from the full list. */}
      <Tappable
        onPress={() => router.push({ pathname: '/my-attendance/[groupId]', params: { groupId: String(group.id) } })}
        surfaceStyle={{ paddingHorizontal: 18, paddingVertical: 14, gap: 8, borderTopWidth: 1, borderTopColor: colors.line }}
        accessibilityRole="button"
        accessibilityLabel={rate != null ? `Attendance ${Math.round(rate * 100)}%, ${s!.present + s!.late} of ${s!.lessons} lessons. Opens every lesson` : 'Attendance: no lessons recorded yet'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="subhead" weight="semiBold" style={{ flex: 1, color: colors.ink }}>
            Attendance
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {rate != null ? `${s!.present + s!.late} of ${s!.lessons} lessons · ${Math.round(rate * 100)}%` : 'No lessons yet'}
          </Text>
          <Icon as={ArrowRight} size={16} color={colors.ink3} />
        </View>
        {rate != null && <ProgressBar value={rate} fill={rate >= 0.9 ? 'fillGood' : rate >= 0.7 ? 'fillWatch' : 'fillBad'} />}
      </Tappable>
      {homework.length > 0 && (
        <Tappable
          onPress={() => router.push({ pathname: '/my-homework/[groupId]', params: { groupId: String(group.id) } })}
          surfaceStyle={{ minHeight: 48, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.line }}
          accessibilityRole="button"
          accessibilityLabel={`Homework checks: ${homework.filter((m) => m.done).length} of ${homework.length} done. Opens each one`}>
          <Text variant="subhead" weight="semiBold" style={{ flex: 1, color: colors.ink }}>
            Homework checks
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {homework.filter((m) => m.done).length} of {homework.length} done
          </Text>
          <Icon as={ArrowRight} size={16} color={colors.ink3} />
        </Tappable>
      )}
    </Card>
  );
}

function Line({ icon, text, label }: { icon: LucideIcon; text: string; label?: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessible accessibilityLabel={label ?? text}>
      <Icon as={icon} size={16} color={colors.ink3} />
      <Text variant="subhead" style={{ flex: 1, color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  );
}
