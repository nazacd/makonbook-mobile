import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView } from 'react-native';

import { ConnectionLine } from '@/components/ConnectionLine';
import { useTabBottomPadding, useTabTopPadding } from '@/components/shell/AppTabs';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { SECTIONS } from '@/components/shell/sections';
import { PushOffer } from '@/components/push/PushOffer';
import { useColors } from '@/design/colors';
import { isDue, useMyAssignments } from '@/lib/api/assignments';
import { useMyAttendance } from '@/lib/api/attendance';
import { statusAt, useCompetitions } from '@/lib/api/competitions';
import { useGamification } from '@/lib/api/gamification';
import { useGoals } from '@/lib/api/learning';
import { useLibrary } from '@/lib/api/library';
import { useMe } from '@/lib/api/queries';
import { newItems, useRoom } from '@/lib/api/room';
import type { Profile } from '@/lib/api/types';
import { useNow } from '@/lib/clock';
import { useHomeLayout, WIDGETS, type WidgetKey } from '@/lib/home/layout';
import { makoMood } from '@/lib/mako';
import { useCatalog, useLocalAttempts, useRuns, useUploadAttempts } from '@/lib/practice/hooks';
import { drillHref, topSkill, toRepair, useAnswered, useResolved } from '@/lib/practice/mistakes';
import { testName } from '@/lib/practice/run';
import { summarize, useCourses } from '@/lib/roadmap/courses';
import { schoolDate } from '@/lib/schedule';
import { useSeason } from '@/lib/season';
import { useVocabSync } from '@/lib/vocab/hooks';
import { useVocabToday } from '@/lib/vocab/today';

import { choosePlan, Continue, DueWork, Mistakes, NextClassCard, RoadmapWidget, Scores, ThisWeek, VocabCard, workHref, YourSat } from './cards';
import { Banner, chooseSlides, MakoLine, PlanCard, SectionHeading, Services, Shortcuts, StudentHeader, type Service, type Shortcut } from './launch';

// The student's Home, a launch pad first (after the SATASHKENT app's): who
// you are and your streak, Mako's line, a banner of nudges, today's plan, four
// shortcuts and a row of the other sections; then what there is to read: the
// SAT goal, the week so far, scores, the road, work due. What is on the phone
// (words, tests) shows offline; the rest needs the server and says so quietly.
// Which of these show, and in what order, is the student's own choice
// ("Dashboard layout", `lib/home/layout.ts`); the top always stays.

/** Today's plan can be put away for the day ("not today"): the day it was, kept per person on the phone. */
function usePlanPutAway(person: number, today: string) {
  const storage = `@makonbook/home/${person}/plan-off`;
  const [day, setDay] = useState<string | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(storage)
      .then(setDay)
      .catch(() => {});
  }, [storage]);
  return {
    away: day === today,
    putAway: () => {
      setDay(today);
      AsyncStorage.setItem(storage, today).catch(() => {});
    },
  };
}

export function StudentHome({ profile }: { profile: Profile }) {
  const colors = useColors();
  const me = useMe();
  const now = useNow();
  const enrolled = profile.status !== 'registered';
  const inGroup = profile.groups.length > 0;

  const attendance = useMyAttendance(inGroup);
  const goals = useGoals();
  const game = useGamification();
  const assignments = useMyAssignments(enrolled && inGroup);
  // A free account that hasn't answered the questions has no roadmap yet: Learn offers them.
  const needsOnboarding = !enrolled && profile.onboarded === false;
  // The roadmaps, with the Foundation course in the old Foundation roadmap's place (lib/roadmap/courses).
  const courses = useCourses(!needsOnboarding);
  const roadmaps = courses.data?.map(summarize);
  const vocab = useVocabToday(now);
  const competitions = useCompetitions();
  const library = useLibrary();
  const room = useRoom();
  const roomNew = room.data ? newItems(room.data).length : 0;
  const runs = useRuns();
  const catalog = useCatalog();
  const attempts = useLocalAttempts();
  const { holiday } = useSeason();
  // Home is where the day starts: send what waits on the phone, fetch what other phones did.
  useUploadAttempts(true);
  useVocabSync(true);
  const [pulling, setPulling] = useState(false);

  const inProgress = Object.values(runs.data ?? {});
  const finished = attempts.data ?? [];
  const finishedCodes = new Set(finished.map((a) => a.code));
  const nextTest = catalog.data?.find((t) => t.version != null && !finishedCodes.has(t.code) && !runs.data?.[t.code]);
  const totals = finished
    .filter((a) => a.total != null)
    .sort((a, b) => a.finished_at.localeCompare(b.finished_at))
    .map((a) => ({ total: a.total!, at: a.finished_at, title: a.title }));

  const soon = (assignments.data ?? []).filter((a) => isDue(a) && Date.parse(a.due_at) - now < 2 * 86_400_000).sort((a, b) => a.due_at.localeCompare(b.due_at))[0];
  const wordsDue = vocab.hasDeck ? vocab.toStudy : 0;
  // What the finished tests on this phone marked wrong and hasn't been repaired.
  const { answered, isPending: answeredPending } = useAnswered();
  const { resolved } = useResolved();
  const repair = toRepair(answered, resolved);
  const top = topSkill(repair);
  const editGoals = () => router.push('/goals');

  const g = game.data;
  const today = schoolDate(now);
  const mood = makoMood({
    now,
    due: soon ? { title: testName(soon.title), dueAt: Date.parse(soon.due_at), to: workHref(soon), inProgress: soon.mine.status === 'in_progress' } : null,
    streak: g?.streak.current ?? 0,
    activeToday: g ? g.streak.days.some((d) => d.day === today && d.active) : false,
    weakest: top ? { skill: top.a.skill, count: top.n, to: drillHref({ subject: top.a.subject, domain: top.a.domain, skill: top.a.skill }) } : null,
    wordsDue,
    hasGoal: !goals.data || !!goals.data.target_total, // not known yet (offline): don't nag
    hasGroup: inGroup,
    needsRoadmap: needsOnboarding,
    holiday,
    onSetGoal: editGoals,
    level: g?.level,
    levelTitle: g?.level_title,
    leveledUpToday: g?.leveled_up_today,
    questsDoneToday: !!g && g.quests.daily.length > 0 && g.quests.daily.every((q) => q.done_at),
  });

  const sums = (attendance.data?.groups ?? []).map((x) => x.summary).filter((s) => s && s.lessons > 0);
  const lessons = sums.reduce((n, s) => n + s.lessons, 0);
  const rate = lessons ? sums.reduce((n, s) => n + s.present + s.late, 0) / lessons : null;

  const target = goals.data?.target_total;
  const plan = choosePlan({ due: soon, now, repair, wordsDue, run: inProgress[0], nextTest });
  const { away, putAway } = usePlanPutAway(profile.id, today);
  const inClass = enrolled && inGroup;
  const dueCount = (assignments.data ?? []).filter(isDue).length;
  const road = roadmaps?.find((r) => r.current) ?? roadmaps?.[0];

  // A competition worth the banner: one that is on and not handed in yet, else the next to open.
  const serverNow = now + (competitions.data?.skew ?? 0);
  const contests = competitions.data?.competitions ?? [];
  const onNow = contests.find((c) => statusAt(c, serverNow) === 'live' && !c.mine?.finished);
  const coming = contests.filter((c) => statusAt(c, serverNow) === 'upcoming').sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
  const contest = onNow ?? coming;

  // The book last read that isn't finished.
  const reading = (library.data ?? []).filter((b) => b.progress && b.progress.page < b.pages).sort((a, b) => b.progress!.updated_at.localeCompare(a.progress!.updated_at))[0];

  const slides = chooseSlides({
    book: reading ? { id: reading.id, title: reading.title, page: reading.progress!.page, pages: reading.pages } : null,
    competition: contest ? { id: contest.id, title: contest.title, live: contest === onNow, mine: !!contest.mine } : null,
    needsRoadmap: needsOnboarding,
    roadmap: road ? { to: road.to, title: road.title, stop: road.current?.unit } : null,
    hasExamDate: goals.data ? !!goals.data.exam_date : null,
    wordsDue,
    enrolled,
    level: g?.level,
    onSetDate: editGoals,
  });
  const shortcuts: Shortcut[] = [
    { section: SECTIONS.bank, title: 'Question Rush', line: 'Race the clock' },
    { section: SECTIONS.training, line: repair.length ? `${repair.length} to repair` : 'Drill your weak spots' },
    inClass ? { section: SECTIONS.homework, line: dueCount ? `${dueCount} due` : 'From your teachers' } : { section: SECTIONS.tests, line: nextTest ? `Next: ${testName(nextTest.title)}` : 'Full SAT practice' },
    needsOnboarding ? { section: SECTIONS.roadmaps, line: 'Build your plan', to: '/onboarding' } : { section: SECTIONS.roadmaps, line: 'Step by step' },
  ];
  const services: Service[] = [
    { section: SECTIONS.words, badge: wordsDue ? `${wordsDue} due` : undefined },
    ...(inClass ? [{ section: SECTIONS.tests }] : []),
    { section: SECTIONS.competitions, badge: onNow ? 'Live' : undefined },
    { section: SECTIONS.library },
    { section: SECTIONS.universities },
    { section: SECTIONS.progress },
    { section: SECTIONS.room, badge: roomNew ? `${roomNew} new` : undefined },
    { section: SECTIONS.problems },
    ...(inClass ? [{ section: SECTIONS.classes }, { section: SECTIONS.levelChecks }, { section: SECTIONS.exams }] : []),
    { section: SECTIONS.sat },
  ];
  // Every widget by name; null when this account has nothing for it (no group, no test half-done).
  const { layout } = useHomeLayout(profile.id);
  const widgets: Record<WidgetKey, ReactNode> = {
    banner: <Banner slides={slides} />,
    plan: away ? null : <PlanCard plan={{ title: plan.title, topic: plan.topic, detail: plan.chips[0]?.[1], to: plan.to }} loading={!vocab.ready || runs.isPending} onDismiss={putAway} />,
    class: inGroup ? <NextClassCard profile={profile} now={now} rate={rate} /> : null,
    shortcuts: <Shortcuts items={shortcuts} />,
    services: (
      <>
        <SectionHeading>More to do</SectionHeading>
        <Services items={services} />
      </>
    ),
    sat: <YourSat goals={goals.data} latest={totals.at(-1)?.total ?? null} now={now} onEdit={editGoals} />,
    week: <ThisWeek g={g} loading={game.isPending} today={today} />,
    scores: <Scores totals={totals} goal={target ?? null} />,
    roadmap: needsOnboarding ? null : <RoadmapWidget list={roadmaps} loading={courses.isPending} />,
    due: inClass ? <DueWork list={assignments.data} loading={assignments.isPending} now={now} /> : null,
    continue: inProgress.length > 0 ? <Continue runs={inProgress} /> : null,
    vocab: <VocabCard v={vocab} now={now} />,
    mistakes: <Mistakes repair={repair} attempts={finished.length} fixed={answered.filter((a) => !a.correct).length - repair.length} loading={answeredPending} />,
  };
  const hidden = new Set(layout.hidden);
  const shown = layout.order.filter((k) => !hidden.has(k) && widgets[k] != null);
  // "Your numbers" is said once, above the first of its cards wherever they were put.
  const firstNumber = shown.find((k) => WIDGETS[k].numbers);
  const padBottom = useTabBottomPadding(96);
  const padTop = useTabTopPadding(8);

  const refresh = async () => {
    setPulling(true);
    await Promise.all([me.refetch(), goals.refetch(), game.refetch(), catalog.refetch(), inGroup && attendance.refetch(), enrolled && inGroup && assignments.refetch()]);
    setPulling(false);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      // Bottom room for the Home button, which stands above the bar, and the Scan button.
      contentContainerStyle={{ paddingTop: padTop, paddingBottom: padBottom, paddingHorizontal: 16, gap: 14 }}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <StudentHeader profile={profile} level={g ? `Level ${g.level} · ${g.level_title}` : undefined} streak={g?.streak.current} atRisk={g?.streak.at_risk} />
      <ConnectionLine />
      {/* Offered once someone is signed in, never at launch; "Not now" puts it away (lib/push/permission). */}
      <PushOffer />
      <MakoLine mood={mood} />
      {shown.map((k) => (
        <Fragment key={k}>
          {k === firstNumber && <SectionHeading>Your numbers</SectionHeading>}
          {widgets[k]}
        </Fragment>
      ))}
      <Pressable onPress={() => router.push('/home-layout')} accessibilityRole="button" accessibilityLabel="Dashboard layout: choose what Home shows" style={({ pressed }) => ({ alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 22, marginTop: 4, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
        <Icon as={SlidersHorizontal} size={16} color={colors.ink2} />
        <Text variant="subhead" weight="semiBold" style={{ color: colors.ink2 }}>
          Dashboard layout
        </Text>
      </Pressable>
    </ScrollView>
  );
}
