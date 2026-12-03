import { router } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useDiscardPractice, usePracticeSets } from '@/lib/api/practiceSets';
import { formatDate, schoolDate } from '@/lib/schedule';

// Every set started in the question bank: review the finished ones, continue
// or discard the open one.

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function PracticeHistoryScreen() {
  const colors = useColors();
  const sets = usePracticeSets();
  const discard = useDiscardPractice();
  const list = sets.data?.sets ?? [];
  const open = (id: string) => router.push({ pathname: '/assessment/[id]', params: { id } });
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={sets.isRefetching} onRefresh={() => sets.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      {sets.isPending ? (
        <Skeleton height={240} radius={20} />
      ) : sets.isError && !sets.data ? (
        <ErrorState title="Couldn’t load your sets" message={describeError(sets.error)} onRetry={() => sets.refetch()} retrying={sets.isFetching} />
      ) : list.length === 0 ? (
        <View style={{ paddingTop: 24 }}>
          <EmptyState picture="emptyAssignments" title="No practice yet" message="Open a subject, choose topics and start." />
        </View>
      ) : (
        <Card padding={0}>
          {list.map((s, i) => (
            <View key={s.id} style={{ padding: 14, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.lineSoft }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
                    {s.practice.title}
                  </Text>
                  <Text variant="footnote" style={{ color: colors.ink3 }}>
                    {formatDate(schoolDate(Date.parse(s.created_at))).slice(5)} · {s.practice.mode === 'own_pace' ? 'own pace' : 'rush'} · {s.questions} {s.questions === 1 ? 'question' : 'questions'}
                    {s.practice.seconds_per_question ? ` · ${clock(s.practice.seconds_per_question)} each` : ''}
                  </Text>
                </View>
                {s.percent != null && (
                  <View>
                    <Chip label={`${s.correct}/${s.total}`} tone={s.percent >= 85 ? 'good' : s.percent >= 60 ? 'watch' : 'bad'} />
                  </View>
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {s.percent != null ? (
                  <Button label="Review" variant="plain" onPress={() => open(s.id)} />
                ) : (
                  <>
                    <Button label="Continue" variant="tonal" onPress={() => open(s.id)} style={{ flex: 1 }} />
                    <Button label="Discard" variant="destructive" onPress={() => discard.mutate(s.id)} loading={discard.isPending && discard.variables === s.id} />
                  </>
                )}
              </View>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}
