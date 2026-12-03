import { router } from 'expo-router';
import { ChevronRight, Clock, Gift, ListChecks, Users } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Card } from '@/components/Card';
import { StartsIn, StatusChips } from '@/components/competitions/parts';
import { Icon } from '@/components/Icon';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { statusAt, useCompetitions, type Competition } from '@/lib/api/competitions';
import { describeError } from '@/lib/api/errors';
import { dueLong } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';

// Competitions (the API's spec 26; the web's "/competitions"): what is on
// now, what is coming and what has ended. Everyone gets the same questions,
// and each student has one try.
export default function CompetitionsScreen() {
  const colors = useColors();
  const q = useCompetitions();
  const skew = q.data?.skew ?? 0;
  const now = useNow() + skew;
  const [pulling, setPulling] = useState(false);
  const list = q.data?.competitions ?? [];
  const live = list.filter((c) => statusAt(c, now) === 'live');
  const upcoming = list.filter((c) => statusAt(c, now) === 'upcoming').sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const ended = list.filter((c) => statusAt(c, now) === 'ended');

  const section = (title: string, items: Competition[]) =>
    items.length > 0 && (
      <View style={{ gap: 10 }}>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
          {title}
        </Text>
        {items.map((c) => (
          <CompetitionCard key={c.id} c={c} now={now} skew={skew} />
        ))}
      </View>
    );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={async () => {
            setPulling(true);
            await q.refetch();
            setPulling(false);
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Timed contests on SAT questions. Everyone gets the same questions, and each student has one try.
      </Text>
      {q.isPending ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={150} radius={20} />
          <Skeleton height={150} radius={20} />
        </View>
      ) : q.isError ? (
        <ErrorState title="Couldn’t load competitions" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : list.length === 0 ? (
        <EmptyState picture="emptyCompetitions" title="No competitions yet" message="When SATMAKON announces one, it shows here, with its date and rules." />
      ) : (
        <>
          {section('Live now', live)}
          {section('Coming up', upcoming)}
          {section('Ended', ended)}
        </>
      )}
    </ScrollView>
  );
}

function CompetitionCard({ c, now, skew }: { c: Competition; now: number; skew: number }) {
  const colors = useColors();
  const status = statusAt(c, now);
  const mine = c.mine;
  const action = status === 'live' && !mine ? 'Take part' : status === 'live' && !mine?.finished ? 'Continue' : status === 'ended' ? 'Results' : 'Details';
  return (
    <Card tint={status === 'live' ? 'pink' : undefined} onPress={() => router.push({ pathname: '/competitions/[id]', params: { id: c.id } })} accessibilityLabel={`${c.title}. ${status === 'live' ? 'Live now' : status === 'upcoming' ? 'Coming up' : 'Ended'}. ${c.questions} questions, ${c.minutes} minutes. ${action}`}>
      <StatusChips c={c} status={status} />
      <Text variant="title3" style={{ color: colors.ink, marginTop: 10 }}>
        {c.title}
      </Text>
      {!!c.prize && (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
          <Icon as={Gift} size={15} color={colors.accent} />
          <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
            {c.prize}
          </Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 10 }}>
        <Meta icon={ListChecks}>{c.questions} questions</Meta>
        <Meta icon={Clock}>{c.minutes} min</Meta>
        {status !== 'upcoming' && <Meta icon={Users}>{c.participants} taken part</Meta>}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
        {status === 'upcoming' ? (
          <StartsIn at={Date.parse(c.starts_at)} skew={skew} />
        ) : (
          <Text variant="footnote" style={{ color: colors.ink2, flexShrink: 1 }}>
            {status === 'live' ? `Ends ${dueLong(c.ends_at)}` : mine?.finished ? `You got ${mine.correct} of ${mine.total}` : `Ended ${dueLong(c.ends_at)}`}
          </Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
            {action}
          </Text>
          <Icon as={ChevronRight} size={16} color={colors.accent} />
        </View>
      </View>
    </Card>
  );
}

function Meta({ icon, children }: { icon: typeof Clock; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Icon as={icon} size={14} color={colors.ink2} />
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        {children}
      </Text>
    </View>
  );
}
