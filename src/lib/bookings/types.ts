import type { ResponseOf } from '@/lib/api/client';
import type { paths } from '@/lib/api/schema';
import type { Schemas } from '@/lib/api/types';

// A teacher books a support session for their own students (the API's spec
// 36.7): the contract's shapes under the names the screens use.

export type Person = Schemas['SupportPerson'];
/** One in a teacher's own words has an id too, once it was booked, but isn't among the office's topics. */
export type TopicRef = Schemas['SupportTopicRef'];

/** What keeps a student from a time. `sure` false: they may have it (an extra lesson of their group). */
export type Busy = Schemas['SupportBusy'];
export type BookingStudent = Schemas['SupportBookStudent'];
/** A free time. `busy`: every student of the list who can't then, ticked or not; `maybe`: those who may have a lesson, which stops nothing. */
export type Slot = Schemas['SupportFreeSlot'];
/** GET …/options: everything for the booking page in one call. */
export type BookingOptions = Schemas['SupportBookOptions'];
/** A session the support teacher planned that these students may join; `places` are those left. */
export type JoinSlot = BookingOptions['join'][number];
export type WhyNot = NonNullable<BookingOptions['why_not']>;

export type Problem = Schemas['SupportProblem'];
/** One teacher's students in one support session. */
export type Booking = Schemas['SupportBooking'];
export type Canceller = NonNullable<Booking['cancelled_by']>;
/** The teacher's bookings: `coming` whole, `past` in pages. */
export type Bookings = ResponseOf<'/v1/teacher/support-bookings', 'get'>;

type Body<O> = O extends { requestBody: { content: { 'application/json': infer B } } } ? B : never;
export type BookInput = Body<paths['/v1/teacher/support-bookings']['post']>;
/** Only what changes. */
export type BookingChange = Body<paths['/v1/teacher/support-bookings/{id}']['put']>;

/** What a refused booking brings along. */
export type Refused = Pick<Schemas['SupportSlotError']['error'], 'nearest' | 'clashes' | 'places'>;

/** The support teacher moves a session of theirs in one step. */
export type MoveOptions = ResponseOf<'/v1/teacher/support/sessions/{id}/slots', 'get'>;
