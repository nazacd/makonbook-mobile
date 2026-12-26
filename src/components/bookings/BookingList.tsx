import { router } from 'expo-router';
import { CalendarPlus, LifeBuoy } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ConnectionLine } from '@/components/ConnectionLine';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { needsLook, useBookings, useEarlierBookings } from '@/lib/api/bookings';
import { describeError } from '@/lib/api/errors';
import { useNow } from '@/lib/clock';
import type { Booking } from '@/lib/bookings/types';

import { BookingCard } from './BookingCard';
import { whyNotWords } from './words';

/** The support lessons a teacher booked for their students: what needs them first, what is coming, and who came to the ones before. */
export function BookingList() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { q } = useBookings();
  const [pulling, setPulling] = useState(false);
  const d = q.data;
  // Without a support teacher nothing can be booked; the other reasons may pass, and the page says them.
  const none = d?.why_not === 'no_support_teacher' || d?.why_not === 'support_off';
  const words = d?.why_not ? whyNotWords(d.why_not, d.message, d.support_teacher?.name) : null;
  const look = (d?.coming ?? []).filter(needsLook);
  const coming = (d?.coming ?? []).filter((b) => !needsLook(b));
  const total = d?.past_total ?? 0;
  const [earlier, setEarlier] = useState(false);
  const more = useEarlierBookings(total, earlier);
  const past = [...(d?.past ?? []), ...(more.data?.pages ?? []).flatMap((p) => p.past)].filter((b, i, all) => all.findIndex((x) => x.id === b.id) === i);
  const first = d?.support_teacher?.name.split(' ')[0];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 14 }}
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
        <ConnectionLine />
        {q.isPending ? (
          <>
            <Skeleton height={110} radius={16} />
            <Skeleton height={110} radius={16} />
          </>
        ) : !d ? (
          <ErrorState title="Couldn’t load your bookings" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : (
          <>
            {words && (d.coming.length > 0 || d.past.length > 0) && <Notice tone="info" title={words.title} message={words.message} />}
            <Part title="Needs a look" list={look} now={now} />
            <Part title="Coming" list={coming} now={now} />
            {d.coming.length === 0 &&
              (words && d.past.length === 0 ? (
                <EmptyState icon={LifeBuoy} title={words.title} message={words.message} />
              ) : (
                <EmptyState icon={LifeBuoy} title="Nothing booked" message={`${first ? `${first} is your support teacher. ` : ''}Book a lesson for a student who needs more help: from here, or from their group’s list.`} />
              ))}
            <Part title="Before" list={past} now={now} />
            {more.isError && <Notice tone="error" message={describeError(more.error)} />}
            {past.length < total && (!earlier || more.isError || more.isFetching || more.hasNextPage) && (
              <Button label={`Show earlier ones (${total - past.length})`} variant="secondary" loading={more.isFetching} onPress={() => (earlier ? void (more.isError && !more.data ? more.refetch() : more.fetchNextPage()) : setEarlier(true))} />
            )}
          </>
        )}
      </ScrollView>
      {d && !none && (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
          <Button label="Book support" icon={CalendarPlus} onPress={() => router.push('/support-bookings/new')} />
        </View>
      )}
    </View>
  );
}

function Part({ title, list, now }: { title: string; list: Booking[]; now: number }) {
  const colors = useColors();
  if (list.length === 0) return null;
  return (
    <>
      <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink, marginTop: 6 }}>
        {title}
      </Text>
      {list.map((b) => (
        <BookingCard key={b.id} b={b} now={now} />
      ))}
    </>
  );
}
