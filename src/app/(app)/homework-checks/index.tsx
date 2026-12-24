import { NotebookPen } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView } from 'react-native';

import { ConnectionLine } from '@/components/ConnectionLine';
import { CheckRow } from '@/components/homework/CheckRow';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { isNotThere, useChecksAhead, useHomeworkDay, useResumeChecks } from '@/lib/api/homework';
import { useNow } from '@/lib/clock';
import { formatDate, schoolDate } from '@/lib/schedule';

// The support teacher's homework checks today, by time (the API's spec 43.3):
// one for each lesson of the teachers they are attached to. Each opens 15
// minutes before its lesson.
export default function HomeworkChecksScreen() {
  const colors = useColors();
  const now = useNow();
  const day = useHomeworkDay();
  const [pulling, setPulling] = useState(false);
  const checks = day.data?.checks ?? [];
  useResumeChecks(true);
  useChecksAhead(checks);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 12 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            void day.refetch().finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <ConnectionLine />
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {formatDate(day.data?.day ?? schoolDate(now))}. Each check opens 15 minutes before its lesson.
      </Text>
      {day.isPending ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={104} radius={16} />)
      ) : day.data ? (
        checks.length > 0 ? (
          checks.map((c) => <CheckRow key={c.id} c={c} />)
        ) : (
          <EmptyState icon={NotebookPen} title="No checks today" message="When a teacher you support has a lesson, its homework check shows up here." />
        )
      ) : isNotThere(day.error) ? (
        <EmptyState icon={NotebookPen} title="For support teachers" message="Homework checks are for the support teachers the office attached to a teacher." />
      ) : (
        <ErrorState title="Couldn’t load the checks" message={describeError(day.error)} onRetry={() => void day.refetch()} retrying={day.isFetching} />
      )}
    </ScrollView>
  );
}
