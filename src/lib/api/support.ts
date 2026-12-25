import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { RequestExtras } from '@/lib/bookings/types';
import { usePerson } from '@/lib/practice/hooks';

import { api } from './client';
import type { Schemas } from './types';

// Support lessons (the API's spec 36): extra help from a support teacher of
// the student's branch. A student asks one for a topic, with a note; the
// request joins a planned session of that topic when one has a seat, or waits
// until the teacher plans one. The API keeps every rule (the notice, the open
// limit, the weekly hours, clashes); the app shows what it says. The web's
// api/support.ts, file for file.

export type Subject = 'english' | 'math';
export type SupportTopic = Schemas['SupportTopic'];
export type SupportTeacherCard = Schemas['SupportTeacherCard'];
export type SupportRequest = Schemas['SupportRequest'];
export type SupportView = Schemas['SupportStudentView'];
export type SupportWindow = Schemas['SupportWindow'];
export type SupportPlanner = Schemas['SupportPlanner'];
export type SupportSession = Schemas['SupportSession'];
export type SupportSessionStudent = SupportSession['students'][number];
export type SupportWaiting = SupportPlanner['waiting'][number];
export type SupportOwnProfile = Schemas['SupportOwnProfile'];

export const SUBJECT_LABEL: Record<Subject, string> = { english: 'Reading and Writing', math: 'Math' };
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Math", "Reading and Writing", or both, for a teacher (empty: both). */
export const subjectsOf = (s: Subject[]): Subject[] => (s.length === 0 ? ['math', 'english'] : s);

/** A request that is still to come: waiting for a time, or booked into a session. */
export const isOpen = (r: SupportRequest) => r.status === 'waiting' || r.status === 'booked';

/** The teacher who booked it for the student; null: they asked themselves (or an older API, which doesn't say). */
export const bookedBy = (r: SupportRequest) => (r as SupportRequest & RequestExtras).booked_by ?? null;

// Students -------------------------------------------------------------------

const mineKey = (person: string) => ['support', person, 'mine'] as const;

export function useSupport(enabled = true) {
  const person = usePerson();
  return useQuery({ queryKey: mineKey(person), enabled, queryFn: () => api.GET('/v1/me/support') });
}

/** Writes a changed request into the screen's query; the teachers' seats are read again. */
function useRequestWrite<T>(write: (input: T) => Promise<SupportRequest>) {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (r) => {
      queryClient.setQueryData<SupportView>(mineKey(person), (v) => (v ? { ...v, requests: [r, ...v.requests.filter((x) => x.id !== r.id)] } : v));
      void queryClient.invalidateQueries({ queryKey: mineKey(person) });
    },
  });
}

export function useAskSupport() {
  return useRequestWrite((body: { teacher_id: number; topic_id: number; note: string }) => api.POST('/v1/me/support/requests', { body }));
}

export function useCancelSupportRequest() {
  return useRequestWrite(({ id, reason }: { id: string; reason: string }) => api.POST('/v1/me/support/requests/{id}/cancel', { params: { path: { id } }, body: { reason } }));
}

export function useRateSupport() {
  return useRequestWrite(({ id, rating, feedback }: { id: string; rating: number; feedback: string }) => api.POST('/v1/me/support/requests/{id}/rating', { params: { path: { id } }, body: { rating, feedback } }));
}

// Support teachers -----------------------------------------------------------
// Teachers the office made support teachers have `me.support`; anyone else is
// answered `not_support_teacher`. Every write answers the planner as it is now.

const plannerKey = (person: string) => ['support', person, 'planner'] as const;

export function usePlanner(enabled = true) {
  const person = usePerson();
  return useQuery({ queryKey: plannerKey(person), enabled, queryFn: () => api.GET('/v1/teacher/support') });
}

export function useReloadPlanner() {
  const person = usePerson();
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: plannerKey(person) });
}

function usePlannerWrite<T>(write: (input: T) => Promise<SupportPlanner>) {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (p) => queryClient.setQueryData(plannerKey(person), p),
  });
}

export function useSaveSupportProfile() {
  return usePlannerWrite((body: SupportOwnProfile) => api.PUT('/v1/teacher/support/profile', { body }));
}

export function useSaveSupportHours() {
  return usePlannerWrite((hours: SupportWindow[]) => api.PUT('/v1/teacher/support/hours', { body: { hours } }));
}

export type PlanInput = { topic_id: number; starts_at: string; minutes: number; capacity: number; room: string; meeting_link: string; note: string; open: boolean };

/** Plans a session: the waiting requests of its topic join it. Answers how many joined and how many were busy then. */
export function usePlanSession() {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PlanInput) => api.POST('/v1/teacher/support/sessions', { body }),
    onSuccess: (r) => queryClient.setQueryData(plannerKey(person), r.planner),
  });
}

export type SessionChange = { capacity: number; room: string; meeting_link: string; note: string; open: boolean };

export function useChangeSession() {
  return usePlannerWrite(({ id, ...body }: SessionChange & { id: string }) => api.PUT('/v1/teacher/support/sessions/{id}', { params: { path: { id } }, body }));
}

export function useCloseSession() {
  return usePlannerWrite((id: string) => api.POST('/v1/teacher/support/sessions/{id}/done', { params: { path: { id } } }));
}

export function useCancelSession() {
  return usePlannerWrite(({ id, reason }: { id: string; reason: string }) => api.POST('/v1/teacher/support/sessions/{id}/cancel', { params: { path: { id } }, body: { reason } }));
}

/** Turns down a waiting request, or takes a student out of a planned session. */
export function useTurnDown() {
  return usePlannerWrite(({ id, reason }: { id: string; reason: string }) => api.POST('/v1/teacher/support/requests/{id}/cancel', { params: { path: { id } }, body: { reason } }));
}

export function useSetMissed() {
  return usePlannerWrite(({ id, missed }: { id: string; missed: boolean }) => api.PUT('/v1/teacher/support/requests/{id}/missed', { params: { path: { id } }, body: { missed } }));
}
