import { useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { BookingCard } from '@/components/bookings/BookingCard';
import { Notice } from '@/components/Notice';
import { ErrorState, Skeleton } from '@/components/States';
import { useColors } from '@/design/colors';
import { useBooking } from '@/lib/api/bookings';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { firstNames } from '@/lib/bookings/slots';
import { useNow } from '@/lib/clock';

// One booking, from the list, a notification, or right after booking (`done`).
export default function BookingScreen() {
  const { id, done } = useLocalSearchParams<{ id: string; done?: string }>();
  const colors = useColors();
  const now = useNow();
  const q = useBooking(id);
  const b = q.data;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 14 }}>
      {b && done && b.status === 'booked' && (
        <Notice tone="success" title={done === 'booked' ? 'Booked' : 'Changed'} message={`${firstNames([...b.students.filter((s) => s.status === 'booked'), b.support_teacher])} are told in the app.`} />
      )}
      {b ? (
        <BookingCard b={b} now={now} whole />
      ) : q.isError ? (
        q.error instanceof ApiError && q.error.status === 404 ? (
          <Notice tone="info" title="This booking isn’t here any more" message="It may be an old one, or another teacher’s." />
        ) : (
          <ErrorState title="Couldn’t open the booking" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <Skeleton height={260} radius={16} />
      )}
    </ScrollView>
  );
}
