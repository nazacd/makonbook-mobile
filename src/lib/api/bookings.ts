import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { BookInput, Booking, BookingChange, BookingOptions, Bookings, MoveOptions, Refused } from '@/lib/bookings/types';
import { usePerson } from '@/lib/practice/hooks';

import { ApiError, request, requestOrNone } from './client';
import { supportOnly, useMe } from './queries';
import type { SupportPlanner } from './support';

// A teacher books a support session with the support teacher the office gave
// them. An older API answers 404: then none of it shows.

const base = '/v1/teacher/support-bookings';
const key = (person: string, ...rest: unknown[]) => ['support-bookings', person, ...rest] as const;
const isNotHere = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 403);

/** The teacher's bookings. `on` false: an older API, or nobody who could book: hide it all. */
export function useBookings() {
  const person = usePerson();
  const me = useMe().data;
  const teacher = me?.kind === 'teacher' && !supportOnly(me);
  const q = useQuery({ queryKey: key(person, 'list'), enabled: teacher, staleTime: 60_000, refetchInterval: 5 * 60_000, queryFn: () => requestOrNone<Bookings>(base) });
  return { q, on: teacher && !!q.data, off: !teacher || q.data === null };
}

const PAST = 20;
/** The past bookings after the list's first page, once they are asked for. Read anew when their number changes: then every page has moved. */
export function useEarlierBookings(total: number, enabled: boolean) {
  const person = usePerson();
  return useInfiniteQuery({
    queryKey: key(person, 'list', 'earlier', total),
    enabled: enabled && total > PAST,
    staleTime: 5 * 60_000,
    initialPageParam: PAST,
    queryFn: ({ pageParam }) => request<Bookings>('GET', `${base}?offset=${pageParam}&limit=${PAST}`),
    getNextPageParam: (last, _all, offset) => (last.past.length > 0 && offset + PAST < total ? offset + PAST : undefined),
  });
}

/** What waits for the teacher: something changed, or somebody else cancelled it and the time hasn't passed. */
export const needsLook = (b: Booking) => (b.status === 'booked' && !!b.problem) || (b.status === 'cancelled' && b.can_change);

export function useBooking(id: string) {
  const person = usePerson();
  return useQuery({ queryKey: key(person, 'one', id), enabled: id !== '', retry: (n, e) => !isNotHere(e) && n < 2, queryFn: () => request<Booking>('GET', `${base}/${id}`) });
}

export type Asked = { group?: number; students?: number[]; topic?: number; /** The topic will be in the teacher's own words, which has its own length. */ ownWords?: boolean; booking?: string };
/** Everything for the booking page. Always read again when it opens: somebody else may have taken a time. */
export function useBookingOptions({ group, students = [], topic, ownWords, booking }: Asked, enabled = true) {
  const person = usePerson();
  const query = [group ? `group_id=${group}` : '', students.length ? `students=${students.join(',')}` : '', ownWords ? 'own_words=true' : topic ? `topic_id=${topic}` : '', booking ? `booking_id=${booking}` : ''].filter(Boolean).join('&');
  return useQuery({ queryKey: key(person, 'options', query), enabled, gcTime: 0, placeholderData: keepPreviousData, refetchOnWindowFocus: true, retry: (n, e) => !isNotHere(e) && n < 2, queryFn: () => request<BookingOptions>('GET', `${base}/options${query ? `?${query}` : ''}`) });
}

/** What a refusal says beside its code: who is busy, the nearest free times. */
export const refusedWith = (e: unknown): Refused => (e instanceof ApiError ? ((e.body as { error?: Refused } | undefined)?.error ?? {}) : {});

function useBookingWrite<T>(write: (input: T) => Promise<Booking>) {
  const person = usePerson();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (b) => {
      qc.setQueryData(key(person, 'one', b.id), b);
      void qc.invalidateQueries({ queryKey: key(person, 'list') });
    },
  });
}

export const useBook = () => useBookingWrite((body: BookInput) => request<Booking>('POST', base, body));
export const useChangeBooking = () => useBookingWrite(({ id, ...body }: BookingChange & { id: string }) => request<Booking>('PUT', `${base}/${id}`, body));
export const useCancelBooking = () => useBookingWrite(({ id, reason }: { id: string; reason: string }) => request<Booking>('POST', `${base}/${id}/cancel`, { reason }));

// The support teacher's side: a session of theirs moved in one step.

export function useMoveOptions(session: string) {
  const person = usePerson();
  return useQuery({ queryKey: ['support', person, 'move', session], gcTime: 0, queryFn: () => request<MoveOptions>('GET', `/v1/teacher/support/sessions/${session}/slots`) });
}

export function useMoveSession() {
  const person = usePerson();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, starts_at }: { id: string; starts_at: string }) => request<SupportPlanner>('POST', `/v1/teacher/support/sessions/${id}/move`, { starts_at }),
    onSuccess: (p) => qc.setQueryData(['support', person, 'planner'], p),
  });
}
