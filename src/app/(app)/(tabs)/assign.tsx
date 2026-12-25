import { Redirect, router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TeacherAssignmentRow } from '@/components/assignments/teacher';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { SegmentedControl } from '@/components/SegmentedControl';
import { HomeworkGroups } from '@/components/sets/HomeworkGroups';
import { UploadRow } from '@/components/sets/UploadRow';
import { useTabBottomPadding } from '@/components/shell/AppTabs';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { groupTitle } from '@/components/TeacherGroupRow';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import { useTeacherAssignments, type Assignment, type AssignmentKind } from '@/lib/api/assignments';
import { describeError } from '@/lib/api/errors';
import { supportOnly, useMe } from '@/lib/api/queries';
import { useHomework, useUploads } from '@/lib/api/sets';
import { useNow } from '@/lib/clock';

// Assign (teachers; the web's "/assignments"). First their groups: what
// homework each has, and "Give homework". Beside it everything set for the
// groups, by state, with a filter per group and kind, and "New assignment"
// (all there is with an API from before teachers' own homework).

type Tab = 'active' | 'past' | 'closed';
const TAB_OF = (a: Assignment): Tab => (a.status === 'closed' ? 'closed' : a.status === 'overdue' ? 'past' : 'active');
const EMPTY: Record<Tab, string> = {
  active: 'Nothing open. Set homework, a level check or an exam for a group.',
  past: 'Nothing past its deadline.',
  closed: 'Nothing closed yet.',
};
const KINDS: [AssignmentKind | 'all', string][] = [
  ['all', 'All kinds'],
  ['homework', 'Homework'],
  ['level_check', 'Level checks'],
  ['exam', 'Exams'],
];

export default function AssignTab() {
  // Not for a support teacher without groups: a link to it lands on Today.
  return supportOnly(useMe().data) ? <Redirect href="/" /> : <Assign />;
}

function Assign() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const me = useMe().data;
  const now = useNow();
  const list = useTeacherAssignments();
  const { q: home, on } = useHomework();
  const uploads = useUploads();
  const [view, setView] = useState<'groups' | 'all'>('groups');
  const [tab, setTab] = useState<Tab>('active');
  const [group, setGroup] = useState<number | 'all'>('all');
  const [kind, setKind] = useState<AssignmentKind | 'all'>('all');
  const [query, setQuery] = useState('');
  const [pulling, setPulling] = useState(false);
  const q = query.trim().toLowerCase();
  const all = (list.data ?? []).filter((a) => (group === 'all' || a.group_id === group) && (kind === 'all' || a.kind === kind) && (!q || a.title.toLowerCase().includes(q)));
  const by = (t: Tab) => all.filter((a) => TAB_OF(a) === t);
  // Open ones by deadline, soonest first; the rest newest first.
  const shown = by(tab).sort((a, b) => (tab === 'active' ? a.due_at.localeCompare(b.due_at) : b.due_at.localeCompare(a.due_at)));
  const groups = me?.groups ?? [];
  const count = (t: Tab) => (list.isPending ? '' : ` · ${by(t).length}`);
  const padBottom = useTabBottomPadding(96);
  const newOne = () => router.push({ pathname: '/assign/new', params: group === 'all' ? {} : { group: String(group) } });
  const onGroups = on && view === 'groups';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: padBottom, gap: 12 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={async () => {
            setPulling(true);
            await Promise.all([list.refetch(), on && home.refetch()]);
            setPulling(false);
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title }}>
          Assign
        </Text>
        <Button label={onGroups ? 'Give homework' : 'New'} icon={Plus} onPress={onGroups ? () => router.push('/homework/give') : newOne} accessibilityHint={onGroups ? 'Your saved sets, a PDF, or SATMAKON’s questions' : 'A new assignment for a group'} />
      </View>
      <Text variant="subhead" style={{ color: colors.ink2, marginTop: -6 }}>
        Homework, level checks and exams for your groups, with deadlines.
      </Text>
      {on && (
        <SegmentedControl
          accessibilityLabel="Assign"
          value={view}
          onChange={setView}
          options={[
            { value: 'groups', label: 'Groups' },
            { value: 'all', label: 'Everything given' },
          ]}
        />
      )}
      {onGroups ? (
        <>
          {uploads.map((u) => (
            <UploadRow key={u.key} u={u} />
          ))}
          {home.data!.groups.length === 0 ? <EmptyState picture="emptyClasses" title="No groups yet" message="Your groups appear once you teach one in HolliHop." /> : <HomeworkGroups groups={home.data!.groups} list={list.data ?? []} now={now} />}
        </>
      ) : (
        <>
          <SegmentedControl
            accessibilityLabel="Which assignments"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'active', label: `Open${count('active')}` },
              { value: 'past', label: `Past${count('past')}` },
              { value: 'closed', label: `Closed${count('closed')}` },
            ]}
          />
          {groups.length > 1 && (
            <Row>
              <Chip label="All groups" selected={group === 'all'} onPress={() => setGroup('all')} />
              {groups.map((g) => (
                <Chip key={g.id} label={groupTitle(g)} selected={group === g.id} onPress={() => setGroup(group === g.id ? 'all' : g.id)} />
              ))}
            </Row>
          )}
          <Row>
            {KINDS.map(([value, label]) => (
              <Chip key={value} label={label} selected={kind === value} onPress={() => setKind(value)} />
            ))}
          </Row>
          {(list.data?.length ?? 0) > 5 && <TextField label="Search" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} returnKeyType="search" on="bg" />}

          {list.isPending ? (
            <View style={{ gap: 10 }}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={84} radius={16} />
              ))}
            </View>
          ) : list.isError ? (
            <ErrorState title="Couldn’t load the assignments" message={describeError(list.error)} onRetry={() => void list.refetch()} retrying={list.isFetching} />
          ) : shown.length === 0 ? (
            <EmptyState picture="emptyAssignments" title={q ? `Nothing matches “${query.trim()}”.` : EMPTY[tab]} message={groups.length ? undefined : 'Your groups appear once you teach one in HolliHop.'} />
          ) : (
            <View style={{ gap: 10 }}>
              {shown.map((a) => (
                <TeacherAssignmentRow key={a.id} a={a} now={now} />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

/** A row of chips that scrolls sideways to the screen's edges. */
function Row({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {children}
    </ScrollView>
  );
}
