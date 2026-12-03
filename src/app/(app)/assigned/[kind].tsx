import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { AssignmentCard, KIND_ICON, kindOfSlug } from '@/components/assignments/AssignmentCard';
import { Card } from '@/components/Card';
import { Notice } from '@/components/Notice';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import { KIND, useMyAssignments, useStartAssignment } from '@/lib/api/assignments';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { tabOf, type Tab } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';

// Homework, Level Checks and Exams (the web's StudentAssignments): what the
// student's teachers set, as cards under New / In progress / Passed, with a
// search. Homework and level checks open the assessment runner; an exam opens
// its mock test.

const EMPTY: Record<Tab, string> = {
  new: 'Nothing new. Fresh work from your teachers lands here.',
  run: 'Nothing half-finished. Clean slate.',
  passed: 'Nothing passed yet. Your first result will land here.',
};

export default function AssignedScreen() {
  const colors = useColors();
  const { kind: slug } = useLocalSearchParams<{ kind: string }>();
  const kind = kindOfSlug(slug) ?? 'homework';
  const k = KIND[kind];
  const me = useMe().data;
  const now = useNow();
  const noGroups = !me || me.kind !== 'student' || me.status === 'registered' || me.groups.length === 0;
  const list = useMyAssignments(!noGroups);
  const start = useStartAssignment();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Tab | null>(null);

  const mine = (list.data ?? []).filter((a) => a.kind === kind);
  const q = query.trim().toLowerCase();
  const shown = mine.filter((a) => !q || a.title.toLowerCase().includes(q) || a.group_name.toLowerCase().includes(q) || (a.lesson?.title ?? '').toLowerCase().includes(q));
  const by = (t: Tab) => shown.filter((a) => tabOf(a) === t);
  // Opens on what is half-done, else what is new, else what is passed.
  const tab: Tab = picked ?? (by('run').length ? 'run' : by('new').length || !by('passed').length ? 'new' : 'passed');
  const cards = by(tab);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={noGroups ? undefined : <RefreshControl refreshing={list.isRefetching} onRefresh={() => list.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <Stack.Screen options={{ title: k.plural }} />
      {noGroups ? (
        <View style={{ paddingTop: 32 }}>
          <EmptyState
            picture="emptyAssignments"
            title={`Teachers set ${k.plural.toLowerCase()} for their groups`}
            message={`Once you study in a SATMAKON group, what your teachers set shows up here, with its deadline.${kind === 'exam' ? ' Mock tests are open for you any time.' : ''}`}
            action={kind === 'exam' ? { label: 'Open mock tests', onPress: () => router.navigate('/practice') } : undefined}
          />
        </View>
      ) : (
        <>
          <SegmentedControl
            accessibilityLabel={`Which ${k.plural.toLowerCase()}`}
            value={tab}
            onChange={setPicked}
            options={[
              { value: 'new', label: 'New', count: list.isPending ? undefined : by('new').length || undefined },
              { value: 'run', label: 'In progress', count: list.isPending ? undefined : by('run').length || undefined },
              { value: 'passed', label: 'Passed', count: list.isPending ? undefined : by('passed').length || undefined },
            ]}
          />
          {mine.length > 3 && <TextField label="Search" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} returnKeyType="search" on="bg" />}
          {start.isError && <Notice tone="error" title="Couldn’t start it" message={describeError(start.error)} />}
          {list.isPending ? (
            [0, 1].map((i) => (
              <Card key={i}>
                <Skeleton width="55%" height={18} />
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <View style={{ flex: 1 }}>
                    <Skeleton height={66} radius={12} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Skeleton height={66} radius={12} />
                  </View>
                </View>
                <View style={{ height: 12 }} />
                <Skeleton height={48} radius={14} />
              </Card>
            ))
          ) : list.isError && !list.data ? (
            <ErrorState title={`Couldn’t load your ${k.plural.toLowerCase()}`} message={describeError(list.error)} onRetry={() => list.refetch()} retrying={list.isFetching} />
          ) : cards.length === 0 ? (
            <View style={{ paddingTop: 24 }}>{q ? <EmptyState icon={SearchX} title={`Nothing here matches “${query.trim()}”`} message="Try another name, or another tab." /> : <EmptyState icon={KIND_ICON[kind]} title={EMPTY[tab]} />}</View>
          ) : (
            cards.map((a) => (
              <AssignmentCard
                key={a.id}
                a={a}
                now={now}
                starting={start.isPending && start.variables === a.id}
                onStart={() => start.mutate(a.id, { onSuccess: (x) => router.push({ pathname: '/assessment/[id]', params: { id: x.id } }) })}
              />
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}
