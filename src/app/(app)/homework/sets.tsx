import { useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { FlatList, View } from 'react-native';

import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { GiveSheet, type Gift } from '@/components/sets/GiveSheet';
import { SetRow } from '@/components/sets/SetRow';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useSets } from '@/lib/api/sets';
import { useNow } from '@/lib/clock';

// Every set a teacher made from their PDFs: found by name, the ones used last
// on top, given again with a press. The archive holds what they don't need now.

export default function SetsScreen() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const colors = useColors();
  const now = useNow();
  const [text, setText] = useState('');
  const [archived, setArchived] = useState(false);
  const [gift, setGift] = useState<Gift | null>(null);
  const q = useDeferredValue(text.trim());
  const { query, sets } = useSets(q, archived);
  return (
    <>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 10 }}
        data={sets}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <SetRow set={item} now={now} onGive={(s) => setGift({ set: s.id, title: s.title, questions: s.questions, subject: s.subject })} />}
        onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && void query.fetchNextPage()}
        refreshing={false}
        onRefresh={() => void query.refetch()}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingTop: fieldTopRoom, paddingBottom: 4 }}>
            <TextField label="Find a set" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} returnKeyType="search" on="bg" />
            <SegmentedControl
              accessibilityLabel="Which sets"
              value={archived ? 'archived' : 'saved'}
              onChange={(v) => setArchived(v === 'archived')}
              options={[
                { value: 'saved', label: 'Saved' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </View>
        }
        ListEmptyComponent={
          query.isPending ? (
            <View style={{ gap: 10 }}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={68} radius={16} />
              ))}
            </View>
          ) : query.isError ? (
            <ErrorState title="Couldn’t load your sets" message={describeError(query.error)} onRetry={() => void query.refetch()} retrying={query.isFetching} />
          ) : (
            <EmptyState picture="emptyAssignments" title={q ? `Nothing is called “${q}”.` : archived ? 'Nothing archived' : 'No saved sets yet'} message={q || archived ? undefined : 'Import a PDF, and its questions stay here for any group.'} />
          )
        }
        ListFooterComponent={query.isFetchNextPageError ? <Button label="Load more" variant="secondary" onPress={() => void query.fetchNextPage()} /> : null}
      />
      {gift && <GiveSheet gift={gift} group={Number(group) || undefined} onClose={() => setGift(null)} />}
    </>
  );
}
