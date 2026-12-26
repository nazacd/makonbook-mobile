import { Redirect } from 'expo-router';

import { BookingList } from '@/components/bookings/BookingList';
import { useBookings } from '@/lib/api/bookings';

// The support lessons a teacher booked. For most teachers /support shows the
// same list; a support teacher has the planner there, and this beside it.
export default function SupportBookings() {
  return useBookings().off ? <Redirect href="/" /> : <BookingList />;
}
