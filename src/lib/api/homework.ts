import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

import type { HomeworkCheck, HomeworkCheckSummary } from '@/lib/homework/marks';
import { kick, loadCheck, openCheck, putCheck, resume, stateOf, subscribe, type CheckState } from '@/lib/homework/queue';
import { usePerson } from '@/lib/practice/hooks';

import { api, ApiError } from './client';
import type { Schemas } from './types';

// The homework check (the API's spec 43.3): at the start of a lesson the
// support teacher attached to its teacher marks each student's homework done
// or not done, and finishing the check tells the parents of those not done.
// The marks themselves go through lib/homework/queue (written on the phone,
// sent in order); here are the lists around it, for the support teacher, the
// group's teachers (read only) and the student (their own marks). An API from
// before it answers 404: then nothing of it is shown.

export type HomeworkGroupCheck = Schemas['HomeworkGroupCheck'];
export type HomeworkMyMark = Schemas['HomeworkMyMark'];

const key = ['homework-checks'] as const;
const dayKey = [...key, 'day'] as const;
const checkKey = (id: string) => [...key, 'check', id] as const;

/** A dropped connection is tried again; a 404 or 403 is an answer (an older API, not a support teacher). */
const retry = (n: number, e: Error) => n < 2 && e instanceof ApiError && e.transient;

/** The part isn't there for this person: an older API, or it isn't for them. */
export const isNotThere = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 403 || e.status === 405);

/** The support teacher's checks today, by time. */
export function useHomeworkDay(enabled = true) {
  return useQuery({
    queryKey: dayKey,
    enabled,
    retry,
    staleTime: 30_000,
    // Checks are laid out, moved and handed over during the day.
    refetchInterval: 60_000,
    queryFn: () => api.GET('/v1/teacher/homework-checks'),
  });
}

/**
 * The checks of a list read ahead, each into the phone: their teachers' names
 * (the list has none), and the cards, there without a connection when the
 * lesson starts.
 */
export function useChecksAhead(checks: HomeworkCheckSummary[]) {
  const person = usePerson();
  useQueries({ queries: checks.map((c) => ({ queryKey: checkKey(c.id), staleTime: 5 * 60_000, retry, queryFn: () => loadCheck(person, c.id) })) });
}

/** Marks left unsent when the app was closed go out as soon as the support teacher's app opens. */
export function useResumeChecks(enabled: boolean) {
  const person = usePerson();
  useEffect(() => {
    if (enabled && person !== 'nobody') void resume(person);
  }, [enabled, person]);
}

/** A check as this phone has it: the server's last answer and the changes on their way. */
export function useCheckState(id: string): CheckState {
  const person = usePerson();
  const get = () => stateOf(person, id);
  return useSyncExternalStore(subscribe, get, get);
}

/** One check: what the phone has of it at once, and read from the server (`q`). */
export function useHomeworkCheck(id: string) {
  const person = usePerson();
  const state = useCheckState(id);
  useEffect(() => void openCheck(person, id), [person, id]);
  const q = useQuery({ queryKey: checkKey(id), retry, staleTime: 30_000, queryFn: () => loadCheck(person, id) });
  // Read from the server again: the connection is back, so what waits goes now.
  const at = q.dataUpdatedAt;
  useEffect(() => {
    if (at > 0) kick();
  }, [at]);
  return { person, state, q };
}

/** Reads the check as the server has it now (before Finish, so what is confirmed is what is there). */
export const readCheck = (person: string, id: string): Promise<HomeworkCheck> => loadCheck(person, id);

/** Finishes a check: 409 `students_unmarked` with students left unmarked, unless confirmed. */
export function useFinishCheck(id: string) {
  const person = usePerson();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (confirm: boolean) => api.POST('/v1/teacher/homework-checks/{checkId}/finish', { params: { path: { checkId: id } }, body: confirm ? { confirm: true } : {} }),
    onSuccess: (check) => {
      putCheck(person, check);
      qc.setQueryData(checkKey(id), check);
      void qc.invalidateQueries({ queryKey: dayKey });
    },
  });
}

/** After a check changed hands or ended: today's list is read again. */
export function useReloadDay() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: dayKey });
}

/** A group's checks of the last 60 days, newest first, for its teachers (read only). */
export function useGroupChecks(groupId: number, enabled = true) {
  return useQuery({
    queryKey: [...key, 'group', groupId],
    enabled,
    retry,
    queryFn: () => api.GET('/v1/teacher/groups/{id}/homework-checks', { params: { path: { id: groupId } } }),
  });
}

/** The student's own marks of the last 60 days, newest first. */
export function useMyHomeworkMarks(enabled = true) {
  return useQuery({
    queryKey: [...key, 'mine'],
    enabled,
    retry,
    queryFn: () => api.GET('/v1/me/homework-checks'),
  });
}
