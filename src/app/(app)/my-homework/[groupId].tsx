import { Stack, useLocalSearchParams } from 'expo-router';
import { NotebookPen } from 'lucide-react-native';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { ListRow } from '@/components/ListRow';
import { Section } from '@/components/Section';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { isNotThere, useMyHomeworkMarks } from '@/lib/api/homework';
import { formatDate } from '@/lib/schedule';

// A student's homework checks in one group (the API's spec 43.3), from
// Classes: each lesson the homework was looked at, and what was found. Plain
// facts, for whoever wants them; it asks for nothing and counts nothing up.
export default function MyHomeworkChecksScreen() {
  const colors = useColors();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const q = useMyHomeworkMarks();
  const marks = (q.data?.marks ?? []).filter((m) => String(m.group.id) === groupId);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 20 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <Stack.Screen options={{ title: 'Homework checks' }} />
      {q.isPending ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={48} radius={12} />)
      ) : q.isError && !q.data && !isNotThere(q.error) ? (
        <ErrorState title="Couldn’t load your homework checks" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : marks.length === 0 ? (
        <EmptyState icon={NotebookPen} title="No checks yet" message="At the start of a lesson a support teacher looks at the homework. What they find shows here." />
      ) : (
        <>
          <Section title="The last two months">
            {marks.map((m, i) => (
              <ListRow
                key={m.check_id}
                label={formatDate(m.day)}
                separator={i > 0}
                accessory={
                  <View>
                    <Chip label={m.done ? 'Done' : 'Not done yet'} tone={m.done ? 'good' : 'neutral'} />
                  </View>
                }
              />
            ))}
          </Section>
          <Text variant="footnote" style={{ color: colors.ink3, textAlign: 'center' }}>
            Homework too hard, or a mark that isn’t right? Talk to your teacher.
          </Text>
        </>
      )}
    </ScrollView>
  );
}
