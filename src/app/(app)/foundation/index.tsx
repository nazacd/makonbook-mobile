import { router } from 'expo-router';
import { ClipboardCheck, Eye, Lock as LockIcon, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { checkState, lockWord, showLock, TestRow, testDetail, testsAfter, unitLock, unitState } from '@/components/foundation/route';
import { ModalSheet } from '@/components/ModalSheet';
import { ExtraNode, Journey, JourneyPending, MapChip, NIGHT, NodeBadge, StopNode, TestNode } from '@/components/roadmap/JourneyMap';
import { Notice } from '@/components/Notice';
import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { courseStanding, extraStopsOf, isAbsent, lessonsById, plainText, useFoundationMap, type ExtraStopEntry, type FoundationLessonEntry, type FoundationMap as Course, type FoundationTest, type FoundationUnit } from '@/lib/api/foundation';
import type { MapCountry } from '@/lib/roadmap/journey';

// The Foundation Math course (the API's spec 41; the web's FoundationMap) on
// the roadmaps' map (components/roadmap/JourneyMap): the route's countries
// with their walls and gates, the 12 university stops on the dotted path, and
// each month's test on the path after its last stop. A stop opens its page
// (foundation/stops/[unitId]: its lessons and checkpoint); a stop a free
// account can't enter says so. A lesson is done, open or locked: for a group
// student `not_started` until the teacher starts it (or marks the place
// before it done), without a group `previous_lesson` until the lesson before
// is done, `enrolled_only` for a free account past its first lessons. The
// group's extra stops (spec 42.5) are small nodes right after their lesson's
// stop. Continue goes to the next open lesson or extra stop. Teachers see the
// same map without progress.

export default function FoundationMapScreen() {
  const map = useFoundationMap();
  if (map.data) return <CourseJourney course={map.data} />;
  if (map.isError && isAbsent(map.error)) return <NotOpen />;
  return <JourneyPending error={map.isError ? describeError(map.error) : null} onRetry={() => map.refetch()} retrying={map.isFetching} />;
}

/** The course is off (or not for this account): said plainly, with the way back. */
function NotOpen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: NIGHT, justifyContent: 'center', padding: 24, paddingTop: insets.top + 24, gap: 16 }}>
      <Notice tone="info" title="Foundation Math" message="This course isn’t open yet. It will appear here when it is." />
      <Button label="Back" variant="secondary" onPress={() => router.back()} />
    </View>
  );
}

/** A place on the map: a stop, an extra stop after one of its lessons, or a month test after its stop. */
type Item = { unit: FoundationUnit; test: FoundationTest | null; extra: { stop: ExtraStopEntry; lesson: FoundationLessonEntry } | null };

function CourseJourney({ course }: { course: Course }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const teacher = course.done_lessons == null;
  const [test, setTest] = useState<FoundationTest | null>(null);
  const st = courseStanding(course);
  const lessons = lessonsById(course);

  // Each country's stops, and a month test after the stop whose lesson it follows.
  const countries = useMemo<MapCountry<Item>[]>(() => {
    const units = new Map(course.units.map((u) => [u.id, u]));
    const placed = new Set<string>();
    const out: MapCountry<Item>[] = course.countries.map((c) => {
      const list = c.units.map((id) => units.get(id)).filter((u): u is FoundationUnit => !!u);
      return {
        name: c.name,
        code: c.code,
        locked: list[0]?.lessons[0]?.lock === 'enrolled_only',
        nodes: list.flatMap((u) => [
          { key: u.id, kind: 'stop' as const, item: { unit: u, test: null, extra: null } },
          ...u.lessons.flatMap((l) => extraStopsOf(l).map((stop) => ({ key: `extra-${stop.id}`, kind: 'extra' as const, item: { unit: u, test: null, extra: { stop, lesson: l } } }))),
          ...testsAfter(course, u).map((t) => {
            placed.add(t.id);
            return { key: `test-${t.id}`, kind: 'test' as const, item: { unit: u, test: t, extra: null } };
          }),
        ]),
      };
    });
    // A test whose lesson isn't on the route goes at the end.
    const last = out[out.length - 1];
    const lastUnit = course.units[course.units.length - 1];
    if (last && lastUnit) for (const t of course.tests) if (!placed.has(t.id)) last.nodes.push({ key: `test-${t.id}`, kind: 'test', item: { unit: lastUnit, test: t, extra: null } });
    return out;
  }, [course]);

  const currentKey = st.next ? (st.next.stop ? `extra-${st.next.stop.id}` : st.next.unit.id) : null;
  const lastDone = [...course.units].reverse().find((u) => unitState(u) === 'done') ?? null;
  const groupLesson = course.group_lesson != null ? [...lessons.values()].find((l) => l.number === course.group_lesson) : undefined;
  // The class on one of its extra stops says so instead of the lesson.
  const groupStop = [...lessons.values()].flatMap(extraStopsOf).find((x) => x.group_state === 'learning');

  const openStop = (u: FoundationUnit) => {
    const lock = unitLock(u);
    if (lock === 'enrolled_only') showLock('enrolled_only');
    else router.push({ pathname: '/foundation/stops/[unitId]', params: { unitId: u.id } });
  };

  const chips =
    groupLesson || groupStop || course.free_lessons != null || teacher ? (
      <>
        {groupStop ? <MapChip icon={Users} text={`Your class is on ${groupStop.title.replace(/^E/, 'e')}`} /> : groupLesson && <MapChip icon={Users} text={`Your class is on lesson ${groupLesson.number}: ${plainText(groupLesson.title)}`} />}
        {course.free_lessons != null && <MapChip icon={LockIcon} text={`Free: first ${course.free_lessons} lessons`} />}
        {teacher && <MapChip icon={Eye} text="Teacher’s view: every lesson is open" />}
      </>
    ) : undefined;

  return (
    <>
      <Journey
        title={course.course.title}
        progress={teacher ? null : { done: st.done, total: st.total }}
        total={st.total}
        chips={chips}
        countries={countries}
        currentKey={currentKey}
        reachedKey={currentKey ?? lastDone?.id ?? null}
        complete={st.complete}
        goals={!teacher}
        next={
          st.next?.stop
            ? {
                university: st.next.unit.stop.university,
                logo: st.next.unit.stop.logo_url,
                country: st.next.country,
                title: st.next.stop.title,
                subtitle: `A revision stop, ${st.next.unit.stop.university}`,
                label: `Continue: ${st.next.stop.title}`,
                onPress: () => router.push({ pathname: '/foundation/extra-stops/[stopId]', params: { stopId: st.next!.stop!.id } }),
              }
            : st.next
            ? {
                university: st.next.unit.stop.university,
                logo: st.next.unit.stop.logo_url,
                country: st.next.country,
                title: plainText(st.next.lesson.title),
                subtitle: `Lesson ${st.next.lesson.number} of ${st.total}, ${st.next.unit.stop.university}`,
                label: `Continue: lesson ${st.next.lesson.number}, ${plainText(st.next.lesson.title)}`,
                onPress: () => router.push({ pathname: '/foundation/lessons/[lessonId]', params: { lessonId: st.next!.lesson.id } }),
              }
            : null
        }
        renderPlace={(p, current) => {
          const { unit: u, test: t, extra } = p.item;
          if (extra) {
            const x = extra.stop;
            const detail = x.state === 'done' ? 'Done' : x.state === 'locked' ? (x.lock === 'not_started' ? 'Not started yet' : 'Locked') : x.group_state === 'learning' ? 'Your class is here' : 'Open';
            return (
              <ExtraNode
                x={p.x}
                y={p.y}
                title={`Extra stop ${x.number}, lesson ${extra.lesson.number}`}
                detail={detail}
                state={x.state}
                current={current}
                label={`${x.title}. ${detail}`}
                onOpen={() => (x.state === 'locked' ? showLock(x.lock, true) : router.push({ pathname: '/foundation/extra-stops/[stopId]', params: { stopId: x.id } }))}
              />
            );
          }
          if (t) {
            const state = checkState(t.progress);
            const after = lessons.get(t.after_lesson)?.number;
            const opens = after ? `Opens with lesson ${after}` : 'Locked';
            const detail = t.progress == null ? `${t.questions} questions` : t.progress.best != null ? `Best ${t.progress.best}%` : state === 'locked' ? opens : `${t.questions} questions, ${t.time_limit_minutes} min`;
            return (
              <TestNode
                x={p.x}
                y={p.y}
                title={`Month ${t.month} test`}
                detail={detail}
                state={state}
                label={`Month ${t.month} test, ${t.questions} questions. ${state === 'done' ? `Passed, best ${t.progress?.best ?? 0}%` : state === 'locked' ? opens : 'Open'}`}
                onOpen={() => setTest(t)}
              />
            );
          }
          const state = unitState(u);
          const done = u.lessons.filter((l) => l.state === 'done').length;
          const cp = u.checkpoint.progress;
          const status = state === 'done' ? 'Done' : state === 'open' ? (teacher ? `${u.lessons.length} lessons` : `${done} of ${u.lessons.length} lessons done`) : lockWord(unitLock(u));
          const checkpoint = cp?.passed ? '. Checkpoint passed' : cp?.best != null ? `. Checkpoint best ${cp.best}%` : '';
          return (
            <StopNode
              x={p.x}
              y={p.y}
              number={u.number}
              title={plainText(u.title)}
              university={u.stop.university}
              logo={u.stop.logo_url}
              state={state}
              country={p.country}
              current={current}
              label={`Stop ${u.number}: ${plainText(u.title)}, ${u.stop.university}. ${status}${checkpoint}`}
              badge={cp && (cp.passed || cp.best != null) ? <NodeBadge icon={ClipboardCheck} tone={cp.passed ? 'good' : 'gold'} /> : undefined}
              onOpen={() => openStop(u)}
            />
          );
        }}
      />
      {test && (
        <ModalSheet onClose={() => setTest(null)} paddingBottom={insets.bottom + 16}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 12 }}>
            <View>
              <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
                Month {test.month}
              </Text>
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                A test of the month’s lessons: timed, practice only
              </Text>
            </View>
            <TestRow kind="month_test" place={test.id} title={`Month ${test.month} test`} detail={testDetail(test)} progress={test.progress} after={lessons.get(test.after_lesson)?.number} onLeave={() => setTest(null)} />
            {teacher && (
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                Students take it once lesson {lessons.get(test.after_lesson)?.number ?? ''} is open. Due dates are set on the website.
              </Text>
            )}
          </View>
        </ModalSheet>
      )}
    </>
  );
}
