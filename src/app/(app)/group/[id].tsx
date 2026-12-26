import { router, useLocalSearchParams } from 'expo-router';
import { BookOpenText, ChevronRight, FileText, LifeBuoy, NotebookPen, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { TeacherAssignmentRow } from '@/components/assignments/teacher';
import { hasHomework } from '@/components/homework/GroupHomework';
import { FlowLog, FlowPlaces, GroupFlowCard } from '@/components/foundation/teacher/Flow';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, Skeleton } from '@/components/States';
import { groupTitle } from '@/components/TeacherGroupRow';
import { Tappable } from '@/components/Tappable';
import { questionPlace } from '@/components/training/AskLater';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useGroupRoadmap, useTeacherAssignments } from '@/lib/api/assignments';
import { useBookings } from '@/lib/api/bookings';
import { describeError } from '@/lib/api/errors';
import { OLD_FOUNDATION_ID, useFoundationGroup, useFoundationMap, useGroupFlow, type GroupFoundation } from '@/lib/api/foundation';
import { useGroupChecks } from '@/lib/api/homework';
import { parkReasonLabel, useGroupParked } from '@/lib/api/learning';
import { useMe } from '@/lib/api/queries';
import { useHomework } from '@/lib/api/sets';
import { useNow } from '@/lib/clock';
import { dayLetters, normalCase } from '@/lib/groups';
import { formatDate, schoolDate } from '@/lib/schedule';

// A group's hub (teachers; the web's "/groups/:id"): its students and how
// far each is along the roadmap, its assignments, the roadmap lesson by
// lesson, and the way to its mock-test results and vocabulary. A Foundation
// group follows the new Foundation Math course while it is on (spec 41.5):
// its students' lessons done are the course's, and the old Foundation
// roadmap is left out. Its lesson flow (spec 42.3) is at the top: where the
// group is and Start learning, Confirm done, Add extra stop, Undo; the Course
// tab lists every place and what was done (the rest of the course's teacher's
// view is the web's).

type Tab = 'course' | 'students' | 'assignments' | 'roadmap' | 'parked';

export default function GroupScreen() {
  const { id, tab: asked } = useLocalSearchParams<{ id: string; tab?: string }>();
  const colors = useColors();
  const group = useMe().data?.groups.find((g) => String(g.id) === id);
  const [chosen, setTab] = useState<Tab | null>(null);
  // The course is on, and this is one of its groups (any other answers 409 not_foundation_group).
  const foundationOn = useFoundationMap().isSuccess;
  const foundation = useFoundationGroup(Number(id), foundationOn && !!group);
  const replaced = foundation.isSuccess;
  // An API from before the lesson flow sends no flow: then there is no flow to show.
  const flow = replaced ? (foundation.data.flow ?? null) : null;
  const tab: Tab = chosen ?? (asked === 'course' && flow ? 'course' : 'students');
  const roadmap = useGroupRoadmap(Number(id));
  // Checks by a support teacher, or homework done in the app: neither with an API from before them.
  const checks = useGroupChecks(Number(id), !!group);
  const own = useHomework();
  const homework = (checks.data?.checks.length ?? 0) > 0 || (replaced && hasHomework(foundation.data));
  const oldOnly = replaced && !!roadmap.data && roadmap.data.courses.every((c) => c.id === OLD_FOUNDATION_ID);
  if (!group) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        <Notice tone="error" message="This isn’t one of your groups." />
      </View>
    );
  }
  const slot = group.schedule[0];
  const title = groupTitle(group);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
          {title}
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {[group.discipline, group.office, slot && `${slot.begin_time}–${slot.end_time} · ${dayLetters(slot.weekdays)}`].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {flow && <GroupFlowCard groupId={group.id} />}
      {/* Homework first, where it can be given: the saved sets, a PDF, and the ways there were. */}
      {own.on && <Button label="Give homework" icon={NotebookPen} variant={flow ? 'secondary' : 'primary'} onPress={() => router.push({ pathname: '/homework/give', params: { group: id } })} />}
      <Button label="New assignment" icon={Plus} variant={flow || own.on ? 'secondary' : 'primary'} onPress={() => router.push({ pathname: '/assign/new', params: { group: id } })} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Way icon={FileText} label="Mock tests" onPress={() => router.push({ pathname: '/practice/group/[id]', params: { id, name: title } })} />
        <Way icon={BookOpenText} label="Vocabulary" onPress={() => router.push({ pathname: '/vocab/group/[id]', params: { id, name: title } })} />
      </View>
      {homework && <Way icon={NotebookPen} label="Homework" fill={false} onPress={() => router.push({ pathname: '/group-homework/[id]', params: { id } })} />}
      <SegmentedControl
        accessibilityLabel="Group sections"
        value={tab}
        onChange={setTab}
        options={[
          ...(flow ? [{ value: 'course' as const, label: 'Course' }] : []),
          { value: 'students' as const, label: 'Students' },
          { value: 'assignments' as const, label: 'Work' },
          ...(oldOnly ? [] : [{ value: 'roadmap' as const, label: 'Roadmap' }]),
          { value: 'parked' as const, label: 'Asked' },
        ]}
      />
      {tab === 'course' && flow ? <CourseFlow groupId={group.id} /> : tab === 'students' ? <Students groupId={group.id} foundation={replaced ? foundation.data : null} /> : tab === 'assignments' ? <Assignments groupId={group.id} /> : tab === 'roadmap' && !oldOnly ? <Roadmap groupId={group.id} hideOldFoundation={replaced} /> : <Parked groupId={group.id} />}
    </ScrollView>
  );
}

// The group's course: every place in order and what was done, from the flow (kept fresh by the card's actions).
function CourseFlow({ groupId }: { groupId: number }) {
  const colors = useColors();
  const q = useGroupFlow(groupId);
  if (q.isPending) return <Skeleton height={240} radius={16} />;
  if (q.isError) return <Notice tone="error" message={describeError(q.error)} />;
  return (
    <View style={{ gap: 14 }}>
      <FlowPlaces flow={q.data} />
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
        What was done
      </Text>
      <FlowLog flow={q.data} />
    </View>
  );
}

function Way({ icon, label, fill = true, onPress }: { icon: typeof FileText; label: string; /** Shares its row. */ fill?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tappable onPress={onPress} radius={14} style={fill ? { flex: 1 } : undefined} surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12 }} accessibilityRole="button" accessibilityLabel={`${label} of this group`}>
      <Icon as={icon} size={18} color={colors.accent} />
      <Text variant="subhead" weight="bold" style={{ color: colors.ink, flex: 1 }}>
        {label}
      </Text>
      <Icon as={ChevronRight} size={16} color={colors.ink3} />
    </Tappable>
  );
}

// Every student at a glance: how far along the roadmap (a Foundation group's: the new course's lessons done).
function Students({ groupId, foundation }: { groupId: number; foundation: GroupFoundation | null }) {
  const colors = useColors();
  const roadmap = useGroupRoadmap(groupId);
  // A support lesson for one of them, a press from their name.
  const bookings = useBookings().on;
  if (roadmap.isPending) return <Skeleton height={240} radius={16} />;
  if (roadmap.isError) return <Notice tone="error" message={describeError(roadmap.error)} />;
  const students = roadmap.data.students;
  const course = new Map((foundation?.students ?? []).map((s) => [s.client_id, { lessons_done: s.done_lessons, lessons_total: foundation!.lessons.length }]));
  if (students.length === 0) return <EmptyState picture="emptyClasses" title="No students yet" message="Students show up here once the office adds them to this group." />;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12 }}>
      {students.map((s, i) => {
        const p = foundation ? course.get(s.client_id) : Object.values(s.courses)[0];
        return (
          <View key={s.client_id} accessible={!bookings} accessibilityLabel={`${normalCase(`${s.first_name} ${s.last_name}`)}${p ? `: ${p.lessons_done} of ${p.lessons_total} lessons` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
            <Avatar kind="student" firstName={s.first_name} lastName={s.last_name} id={s.client_id} size={36} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
                {normalCase(`${s.first_name} ${s.last_name}`)}
              </Text>
              {p ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <ProgressBar value={p.lessons_total ? p.lessons_done / p.lessons_total : 0} height={5} />
                  </View>
                  <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                    {p.lessons_done}/{p.lessons_total} lessons
                  </Text>
                </View>
              ) : (
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  No roadmap
                </Text>
              )}
            </View>
            {bookings && (
              <Pressable
                onPress={() => router.push({ pathname: '/support-bookings/new', params: { group: String(groupId), students: String(s.client_id) } })}
                accessibilityRole="button"
                accessibilityLabel={`Book support for ${normalCase(`${s.first_name} ${s.last_name}`)}`}
                style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.line : colors.surface2 })}>
                <Icon as={LifeBuoy} size={19} color={colors.accent} />
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Assignments({ groupId }: { groupId: number }) {
  const list = useTeacherAssignments(groupId);
  const now = useNow();
  if (list.isPending) return <Skeleton height={200} radius={16} />;
  if (list.isError) return <Notice tone="error" message={describeError(list.error)} />;
  const all = [...(list.data ?? [])].sort((a, b) => Number(a.status === 'closed') - Number(b.status === 'closed') || b.due_at.localeCompare(a.due_at));
  if (all.length === 0) return <EmptyState picture="emptyAssignments" title="Nothing set for this group yet" message="New assignment sets homework, a level check or an exam." />;
  return (
    <View style={{ gap: 10 }}>
      {all.map((a) => (
        <TeacherAssignmentRow key={a.id} a={a} now={now} showGroup={false} />
      ))}
    </View>
  );
}

// "Ask later", for the teacher: what the group's students parked and haven't sorted out yet, newest first,
// with what went wrong and their note, so the class can go over it.
function Parked({ groupId }: { groupId: number }) {
  const colors = useColors();
  const parked = useGroupParked(groupId);
  if (parked.isPending) return <Skeleton height={160} radius={16} />;
  if (parked.isError) return <Notice tone="error" message={describeError(parked.error)} />;
  const waiting = (parked.data ?? []).filter((p) => p.status === 'waiting').sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (waiting.length === 0) return <EmptyState picture="emptySaved" title="Nothing waiting" message="Questions students park with Ask later show here, to go over in class." />;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12 }}>
      {waiting.map((p, i) => (
        <View key={p.id} accessible style={{ gap: 2, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink, flexShrink: 1 }}>
              {normalCase(`${p.student.first_name} ${p.student.last_name}`)}
            </Text>
            {/* The school's day, not the day in UTC: a question parked after midnight in Tashkent is today's. */}
            <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
              {formatDate(schoolDate(Date.parse(p.created_at)))}
            </Text>
          </View>
          <Text variant="footnote" style={{ color: colors.ink }}>
            {parkReasonLabel(p.reason)}
            <Text variant="footnote" style={{ color: colors.ink3 }}>{` · ${questionPlace({ title: p.test, subject: p.subject, module: p.module, position: p.position })}`}</Text>
          </Text>
          {!!p.note && (
            <Text variant="footnote" numberOfLines={3} style={{ color: colors.ink2 }}>
              “{p.note}”
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

// Students × lessons: a square per lesson for each student, so a phone shows the whole course without a table.
function Roadmap({ groupId, hideOldFoundation }: { groupId: number; hideOldFoundation: boolean }) {
  const colors = useColors();
  const q = useGroupRoadmap(groupId);
  const [courseIdx, setCourseIdx] = useState(0);
  if (q.isPending) return <Skeleton height={300} radius={16} />;
  if (q.isError) return <Notice tone="error" message={describeError(q.error)} />;
  // The old Foundation roadmap gives way to the new course (its teacher's view is on the website).
  const data = hideOldFoundation ? { ...q.data, courses: q.data.courses.filter((c) => c.id !== OLD_FOUNDATION_ID) } : q.data;
  if (data.courses.length === 0) return <EmptyState picture="emptyClasses" title="No roadmap for this group" message="Its discipline doesn’t name a curriculum course, or the course isn’t loaded yet." />;
  const course = data.courses[Math.min(courseIdx, data.courses.length - 1)]!;
  const legend: [string, string][] = [
    ['Done', colors.good],
    ['Check passed', colors.fillWatch],
    ['Open', colors.accent],
    ['Locked', colors.track],
  ];
  return (
    <View style={{ gap: 12 }}>
      {data.courses.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {data.courses.map((c, i) => (
            <Chip key={c.id} label={c.title} selected={i === courseIdx} onPress={() => setCourseIdx(i)} />
          ))}
        </View>
      )}
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
          {course.title}
        </Text>
        {` · ${course.lessons.length} lessons, a square each, in order.`}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {legend.map(([label, color]) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
            <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
              {label}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12 }}>
        {data.students.length === 0 && (
          <Text variant="subhead" style={{ color: colors.ink2, paddingVertical: 14 }}>
            No students in this group yet.
          </Text>
        )}
        {data.students.map((s, i) => {
          const p = s.courses[course.id];
          const now = p ? course.lessons.find((l) => l.id === p.current_lesson_id) : undefined;
          return (
            <View key={s.client_id} accessible accessibilityLabel={`${normalCase(`${s.first_name} ${s.last_name}`)}${p ? `: ${p.lessons_done} of ${p.lessons_total} lessons done${now ? `, now on ${now.title}` : ''}` : ': not on this course'}`} style={{ gap: 6, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink, flexShrink: 1 }}>
                  {normalCase(`${s.first_name} ${s.last_name}`)}
                </Text>
                {p && (
                  <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                    {p.lessons_done}/{p.lessons_total}
                  </Text>
                )}
              </View>
              {p ? (
                <>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
                    {p.lessons.map((l, k) => (
                      <View key={k} style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: l.status === 'done' ? colors.good : l.passed ? colors.fillWatch : l.status === 'open' ? colors.accent : colors.track }} />
                    ))}
                  </View>
                  {now && (
                    <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink3 }}>
                      Now: {now.title}
                    </Text>
                  )}
                </>
              ) : (
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  Not on this course
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
