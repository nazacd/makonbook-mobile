import { router } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';

import { assignedHref, KIND_ICON } from '@/components/assignments/AssignmentCard';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConnectionLine } from '@/components/ConnectionLine';
import { ListRow } from '@/components/ListRow';
import { Section } from '@/components/Section';
import { SECTIONS } from '@/components/shell/sections';
import { RoadmapCard, UnlockRoadmap } from '@/components/roadmap/RoadmapCard';
import { Skeleton } from '@/components/States';
import { useTabBottomPadding, useTabTopPadding } from '@/components/shell/AppTabs';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { isDue, KIND, useMyAssignments, type AssignmentKind } from '@/lib/api/assignments';
import { useMe } from '@/lib/api/queries';
import { useNow } from '@/lib/clock';
import { summarize, useCourses } from '@/lib/roadmap/courses';

// Learn: the student's roadmaps (a free account that hasn't answered the
// questions yet is offered them first: they build its roadmap; the new
// Foundation Math course stands in the old Foundation roadmap's card while it
// is on: lib/roadmap/courses), what the
// teachers set (homework, level checks, exams), and, as their milestones
// arrive, the library and universities.

const KINDS: AssignmentKind[] = ['homework', 'level_check', 'exam'];

export default function LearnTab() {
  const colors = useColors();
  const me = useMe().data;
  const now = useNow();
  const inGroup = !!me && me.kind === 'student' && me.status !== 'registered' && me.groups.length > 0;
  const list = useMyAssignments(inGroup);
  const all = list.data ?? [];
  const student = me?.kind === 'student';
  const free = student && me.status === 'registered';
  const needsOnboarding = free && me.onboarded === false;
  const roadmaps = useCourses(student && !needsOnboarding);
  const padBottom = useTabBottomPadding(96);
  const padTop = useTabTopPadding(16);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: padTop, paddingBottom: padBottom, paddingHorizontal: 16, gap: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={list.isRefetching || roadmaps.isRefetching}
          onRefresh={() => {
            if (inGroup) list.refetch();
            if (student && !needsOnboarding) roadmaps.refetch();
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title }}>
        Learn
      </Text>
      <ConnectionLine />

      {student && (
        <View style={{ gap: 12 }}>
          <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink2, paddingHorizontal: 4 }}>
            Your roadmaps
          </Text>
          {needsOnboarding ? (
            <UnlockRoadmap />
          ) : roadmaps.isPending ? (
            <Skeleton height={176} radius={20} />
          ) : roadmaps.isError && !roadmaps.data ? (
            <Text variant="subhead" style={{ color: colors.ink2, paddingHorizontal: 4 }}>
              Your roadmaps didn’t load. Pull down to try again.
            </Text>
          ) : (roadmaps.data ?? []).length === 0 ? (
            <Text variant="subhead" style={{ color: colors.ink2, paddingHorizontal: 4 }}>
              Your roadmap appears here once you’re in a Math or English group at SATMAKON.
            </Text>
          ) : (
            <>
              {roadmaps.data!.map((c) => (
                <RoadmapCard key={c.id} c={summarize(c)} />
              ))}
              {free && <Button label="Answer the questions again" variant="plain" onPress={() => router.push('/onboarding')} accessibilityHint="For a different level or subject. Your progress stays." />}
            </>
          )}
        </View>
      )}

      <Section title="From your teachers" footer={inGroup ? undefined : 'Teachers set work for their groups. Once you study in a SATMAKON group, it shows up here with its deadline.'}>
        {KINDS.map((kind, i) => {
          const mine = all.filter((a) => a.kind === kind);
          const due = mine.filter(isDue);
          const late = due.filter((a) => Date.parse(a.due_at) < now).length;
          const subtitle = !inGroup ? undefined : list.isPending ? 'Loading…' : list.isError && !list.data ? 'Didn’t load' : mine.length === 0 ? 'Nothing set yet' : due.length === 0 ? 'All done' : `${due.length} to do${late ? ` · ${late} overdue` : ''}`;
          return (
            <ListRow
              key={kind}
              icon={KIND_ICON[kind]}
              label={KIND[kind].plural}
              subtitle={subtitle}
              separator={i > 0}
              onPress={() => router.push(assignedHref(kind))}
              accessory={
                due.length > 0 ? (
                  <View>
                    <Chip label={String(due.length)} tone={late ? 'bad' : 'primary'} />
                  </View>
                ) : undefined
              }
            />
          );
        })}
      </Section>

      {/* The other places to learn from, each with its own screen. */}
      <Section title="More to learn from">
        <ListRow icon={SECTIONS.library.icon} label={SECTIONS.library.label} subtitle="SAT MAKON’s own books, to read in the app" onPress={() => router.push(SECTIONS.library.href)} />
        <ListRow icon={SECTIONS.universities.icon} label={SECTIONS.universities.label} subtitle="Where your score can take you" separator onPress={() => router.push(SECTIONS.universities.href)} />
      </Section>
    </ScrollView>
  );
}
