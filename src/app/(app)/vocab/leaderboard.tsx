import { Crown, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { apiUrl } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { useLeaderboard, type BoardEntry } from '@/lib/api/vocabSocial';
import { MEDAL, monthName } from '@/lib/vocab/board';

type Scope = 'groups' | 'all';

// The month's vocabulary leaderboard (the API's spec 11.5; the web's
// /words/leaderboard). Enrolled students choose between their groups and
// everyone; free accounts see everyone. Points: one for each word reviewed on
// a day, and 2 for each right answer in a game.
export default function LeaderboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const me = useMe().data;
  const enrolled = me?.kind === 'student' && me.status !== 'registered';
  const [scope, setScope] = useState<Scope>(enrolled ? 'groups' : 'all');
  const board = useLeaderboard(enrolled ? scope : 'all');
  const [pulling, setPulling] = useState(false);
  const data = board.data;
  const mine = data?.me;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              board.refetch().finally(() => setPulling(false));
            }}
            tintColor={colors.ink2}
            colors={[colors.ink]}
            progressBackgroundColor={colors.surface}
          />
        }>
        {enrolled && (
          <SegmentedControl<Scope>
            accessibilityLabel="Whose board"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'groups', label: 'My groups' },
              { value: 'all', label: 'Everyone' },
            ]}
          />
        )}
        {data && (
          <Text variant="subhead" weight="semiBold" style={{ color: colors.ink }}>
            {monthName(data.month)} · {data.learners} {data.learners === 1 ? 'learner' : 'learners'}
          </Text>
        )}
        <Text variant="footnote" style={{ color: colors.ink2, marginTop: data ? -8 : 0 }}>
          A point for each word you review in a day, and 2 for each right answer in a game (up to 100 a day from games). It starts again on the 1st.
        </Text>
        {board.isPending ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={210} radius={20} />
            <Skeleton height={56} radius={12} />
            <Skeleton height={56} radius={12} />
          </View>
        ) : board.isError ? (
          <ErrorState title="Couldn’t load the board" message={describeError(board.error)} onRetry={() => board.refetch()} retrying={board.isFetching} />
        ) : data!.entries.length === 0 ? (
          <EmptyState icon={Trophy} title="Nobody on the board yet" message="Study a few words or play a game: the first points of the month put you at the top." />
        ) : (
          <>
            <Podium entries={data!.entries.slice(0, 3)} />
            {data!.entries.length > 3 && (
              <View accessibilityRole="list" style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}>
                {data!.entries.slice(3).map((e, i) => (
                  <Row key={`${e.rank}-${e.name}-${i}`} entry={e} first={i === 0} />
                ))}
              </View>
            )}
            {!mine && me?.kind === 'student' && (
              <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center', marginTop: 4 }}>
                You’re not on the board yet this month. Study a few words to join in.
              </Text>
            )}
          </>
        )}
      </ScrollView>
      {/* On a board long enough to scroll, or one the student is below, their own place stays in view. */}
      {mine && data!.entries.length > 0 && (mine.rank > data!.entries.length || data!.entries.length > 8) && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface, paddingBottom: insets.bottom }}>
          <Row entry={mine} first own />
        </View>
      )}
    </View>
  );
}

function nameParts(name: string) {
  const [first = '', ...rest] = name.split(' ');
  return { first, last: rest.join(' ') };
}

function Row({ entry: e, first, own = false }: { entry: BoardEntry; first: boolean; /** The bar at the bottom: "Your place". */ own?: boolean }) {
  const colors = useColors();
  const n = nameParts(e.name);
  return (
    <View
      accessible
      accessibilityLabel={`${own ? 'Your place: ' : ''}${e.rank}. ${e.name}${e.me && !own ? ' (you)' : ''}, ${e.points} points`}
      style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.line, backgroundColor: e.me && !own ? colors.accentTint : 'transparent' }}>
      <Text variant="subhead" weight="bold" style={{ color: colors.ink2, width: 28, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {e.rank}
      </Text>
      <Avatar kind="student" firstName={n.first} lastName={n.last} id={e.rank * 7 + e.name.length} size={34} photoUrl={apiUrl(e.photo_url) ?? undefined} />
      <View style={{ flex: 1 }}>
        {own && (
          <Text variant="micro" style={{ color: colors.ink3 }}>
            Your place
          </Text>
        )}
        <Text variant="body" weight={e.me ? 'bold' : undefined} numberOfLines={1} style={{ color: e.me ? colors.accent : colors.ink }}>
          {e.me ? 'You' : e.name}
        </Text>
      </View>
      <Text variant="subhead" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
        {e.points.toLocaleString('en-US')}
      </Text>
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        pts
      </Text>
    </View>
  );
}

// The steps' heights: the winner in the middle, tallest.
const STEP = [112, 84, 64];

/** The first three on steps over the brand's deep purple (the same in both themes). */
function Podium({ entries }: { entries: BoardEntry[] }) {
  const colors = useColors();
  // Second, first, third.
  const order = [1, 0, 2].filter((i) => entries[i]);
  return (
    <View accessibilityLabel="The top three" style={{ borderRadius: 24, backgroundColor: colors.primaryDeep, paddingTop: 20, paddingHorizontal: 12, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        {order.map((i) => {
          const e = entries[i]!;
          const n = nameParts(e.name);
          const medal = MEDAL[i]!;
          const size = i === 0 ? 60 : 48;
          return (
            <View key={`${e.rank}-${e.name}`} accessible accessibilityLabel={`Place ${e.rank}: ${e.name}${e.me ? ' (you)' : ''}, ${e.points} points`} style={{ flex: 1, alignItems: 'center' }}>
              {i === 0 && <Icon as={Crown} size={22} color={MEDAL[0]!.bg} />}
              <View style={{ marginTop: 4, padding: 3, borderRadius: 999, backgroundColor: e.me ? '#ffffff' : withAlpha('#ffffff', 0.25) }}>
                <Avatar kind="student" firstName={n.first} lastName={n.last} id={e.rank * 7 + e.name.length} size={size} photoUrl={apiUrl(e.photo_url) ?? undefined} />
              </View>
              <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: '#ffffff', marginTop: 6, maxWidth: '100%' }}>
                {e.me ? 'You' : n.first || e.name}
              </Text>
              <Text variant="caption" weight="medium" style={{ color: withAlpha('#ffffff', 0.75), fontVariant: ['tabular-nums'] }}>
                {e.points.toLocaleString('en-US')} pts
              </Text>
              <View style={{ alignSelf: 'stretch', height: STEP[i], marginTop: 8, alignItems: 'center', paddingTop: 8, borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: withAlpha('#ffffff', 0.15) }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: medal.bg }}>
                  <Text variant="callout" weight="extraBold" style={{ color: medal.fg, fontVariant: ['tabular-nums'] }}>
                    {e.rank}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
