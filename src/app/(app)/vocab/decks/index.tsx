import { router, useLocalSearchParams } from 'expo-router';
import { Globe2, Library, Plus, ShieldAlert } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { DeckRow } from '@/components/vocab/decks';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { useCommunity, useMyDecks } from '@/lib/api/vocabSocial';

type Tab = 'mine' | 'community' | 'moderation';

// Decks (the API's spec 11.6; the web's /words/decks): the student's own
// decks and the ones they added, and the community's shared decks to look
// inside and add. Teachers get the community and, under "To check", the decks
// hidden or reported.
export default function DecksScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ tab?: string }>();
  const teacher = useMe().data?.kind === 'teacher';
  const [tab, setTab] = useState<Tab>(teacher ? (params.tab === 'moderation' ? 'moderation' : 'community') : params.tab === 'community' ? 'community' : 'mine');
  const mine = useMyDecks(!teacher);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const community = useCommunity(tab === 'moderation' ? '' : search, tab === 'moderation');
  const [pulling, setPulling] = useState(false);
  const shown = tab === 'mine' ? mine : community;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 14 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            shown.refetch().finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.ink]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {teacher ? 'Decks students made and shared.' : 'Your own words, and decks other students shared.'}
      </Text>
      <SegmentedControl<Tab>
        accessibilityLabel="Which decks"
        value={tab}
        onChange={setTab}
        options={
          teacher
            ? [
                { value: 'community', label: 'Community' },
                { value: 'moderation', label: 'To check' },
              ]
            : [
                { value: 'mine', label: 'My decks' },
                { value: 'community', label: 'Community' },
              ]
        }
      />

      {tab === 'mine' ? (
        <>
          <Button label="Make a deck" icon={Plus} variant="tonal" onPress={() => router.push('/vocab/decks/new')} />
          {mine.isPending && !mine.data ? (
            <Rows />
          ) : mine.isError && !mine.data ? (
            <ErrorState title="Couldn’t load your decks" message={describeError(mine.error)} onRetry={() => mine.refetch()} retrying={mine.isFetching} />
          ) : (mine.data ?? []).length === 0 ? (
            <EmptyState icon={Library} title="No decks yet" message="Make one with words from your reading, or add a deck another student shared. Its words join your flashcards and games." action={{ label: 'See the community’s decks', onPress: () => setTab('community') }} />
          ) : (
            <View style={{ gap: 10 }}>
              {mine.data!.map((d) => (
                <DeckRow key={d.id} deck={d} />
              ))}
            </View>
          )}
        </>
      ) : (
        <>
          {tab === 'community' && (
            <TextField
              label="Search decks"
              value={q}
              onChangeText={(t) => {
                setQ(t);
                if (t === '') setSearch('');
              }}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={() => setSearch(q.trim())}
            />
          )}
          {community.isPending ? (
            <Rows />
          ) : community.isError ? (
            <ErrorState title="Couldn’t load the decks" message={describeError(community.error)} onRetry={() => community.refetch()} retrying={community.isFetching} />
          ) : community.data.length === 0 ? (
            tab === 'moderation' ? (
              <EmptyState icon={ShieldAlert} title="Nothing to check" message="Decks students report, and decks you hid, show up here." />
            ) : (
              <EmptyState icon={Globe2} title={search ? 'No deck matches' : 'No shared decks yet'} message={search ? 'Try other words.' : teacher ? 'Decks appear here once students share them.' : 'Make a deck and share it: it could be the first.'} />
            )
          ) : (
            <View style={{ gap: 10 }}>
              {community.data.map((d) => (
                <DeckRow key={d.id} deck={d} community teacher={teacher} />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function Rows() {
  return (
    <View style={{ gap: 10 }}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={92} radius={20} />
      ))}
    </View>
  );
}
