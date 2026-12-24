import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView } from 'react-native';

import { ConnectionLine } from '@/components/ConnectionLine';
import { GroupChecks, GroupInApp, hasHomework } from '@/components/homework/GroupHomework';
import { Notice } from '@/components/Notice';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ErrorState, Skeleton } from '@/components/States';
import { groupTitle } from '@/components/TeacherGroupRow';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useFoundationGroup, useFoundationMap } from '@/lib/api/foundation';
import { isNotThere, useGroupChecks } from '@/lib/api/homework';
import { useMe } from '@/lib/api/queries';

type Tab = 'checks' | 'app';

// A group's homework, for its teachers (read only): the support teacher's
// checks and each student's homework in the app (components/homework/GroupHomework).
export default function GroupHomeworkScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useMe().data?.groups.find((g) => String(g.id) === id);
  const checks = useGroupChecks(Number(id), !!group);
  const course = useFoundationGroup(Number(id), useFoundationMap().isSuccess && !!group);
  const [tab, setTab] = useState<Tab>('checks');
  const [pulling, setPulling] = useState(false);
  const inApp = hasHomework(course.data);
  const shown: Tab = inApp ? tab : 'checks';
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 14 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            void Promise.all([checks.refetch(), inApp ? course.refetch() : null]).finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Stack.Screen options={{ title: group ? `Homework, ${groupTitle(group)}` : 'Homework' }} />
      <ConnectionLine />
      {inApp && (
        <SegmentedControl<Tab>
          accessibilityLabel="Show"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'checks', label: 'Checks in class' },
            { value: 'app', label: 'In the app' },
          ]}
        />
      )}
      {!group ? (
        <Notice tone="error" message="This isn’t one of your groups." />
      ) : shown === 'app' ? (
        <GroupInApp g={course.data!} />
      ) : checks.data ? (
        <GroupChecks checks={checks.data.checks} />
      ) : checks.isPending ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={60} radius={16} />)
      ) : isNotThere(checks.error) ? (
        <Notice tone="info" message="There are no homework checks for this group." />
      ) : (
        <ErrorState title="Couldn’t load the checks" message={describeError(checks.error)} onRetry={() => void checks.refetch()} retrying={checks.isFetching} />
      )}
    </ScrollView>
  );
}
