import { useQuery, useQueryClient } from '@tanstack/react-query';

import { usePerson } from '@/lib/practice/hooks';
import { readStream } from '@/lib/sse';

import { api, ApiError } from './client';
import { aiAnswer } from './consent';
import { useMe } from './queries';
import type { ErrorCode, Schemas } from './types';

// Mako the tutor (the API's spec 34): hints, Ask, Solve together and Remix on
// a question, for enrolled students. The API decides how far he may go
// (guide: the answer held back; full: the work is over) and counts what a
// teacher sees; the app only draws. A message's answer comes as a stream.
// The web's api/tutor.ts, file for file.

export type TutorOpened = Schemas['TutorOpened'];
export type TutorMessage = Schemas['TutorMessage'];
export type TutorThread = Schemas['TutorThread'];
export type TutorSent = Schemas['TutorSent'];
export type TutorSendInput = Schemas['TutorSendInput'];
export type TutorRemix = Schemas['TutorRemix'];

export const tutorKey = (person: string) => ['tutor', person] as const;

/** Whether Mako is here for the reader (enrolled, and set up on the server), and today's allowance. */
export function useTutorStatus(enabled = true) {
  const person = usePerson();
  return useQuery({ queryKey: [...tutorKey(person), 'status'], enabled, staleTime: 60_000, retry: false, queryFn: () => api.GET('/v1/me/tutor') });
}

/**
 * Whether Mako would be here, but the person chose not to let their text go to
 * an AI: then his places say so. Not for a set where he isn't offered.
 */
export function useMakoOff(): boolean {
  const me = useMe().data;
  return me?.kind === 'student' && me.status !== 'registered' && aiAnswer(me) === false;
}

/** Whether Mako is offered to the person using the app: a student in the school's groups, on a server that has him. */
export function useMakoHere(): boolean {
  const me = useMe().data;
  const student = me?.kind === 'student' && me.status !== 'registered';
  const status = useTutorStatus(student);
  return student && aiAnswer(me) !== false && !!status.data?.available;
}

/** Mako opened on a question (in a set, or not). */
export function useTutorOpen(questionId: string | null, assessmentId?: string, enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: [...tutorKey(person), 'open', questionId, assessmentId ?? ''],
    enabled: enabled && !!questionId,
    retry: false,
    queryFn: () => api.GET('/v1/me/tutor/questions/{id}', { params: { path: { id: questionId! }, query: assessmentId ? { assessment_id: assessmentId } : {} } }),
  });
}

/** An earlier conversation. */
export const fetchThread = (id: string) => api.GET('/v1/me/tutor/threads/{id}', { params: { path: { id } } });

/** Opens the hints up to n; they all come back. */
export const openHints = (questionId: string, assessmentId: string | undefined, n: number) => api.POST('/v1/me/tutor/questions/{id}/hints', { params: { path: { id: questionId } }, body: { assessment_id: assessmentId, n } });

/** How hard a remix is against its question. */
export type RemixLevel = NonNullable<TutorRemix['difficulty']>;

export const requestRemix = (questionId: string, assessmentId: string | undefined, difficulty: RemixLevel) => api.POST('/v1/me/tutor/questions/{id}/remix', { params: { path: { id: questionId } }, body: { assessment_id: assessmentId, difficulty } });

export const checkRemix = (id: string, answer: string) => api.POST('/v1/me/tutor/remixes/{id}/check', { params: { path: { id } }, body: { answer } });

/**
 * Sends a message (or presses a button) and reads Mako's answer as it is
 * written: `thread` once the conversation is known, `text` for each piece.
 * Resolves with the whole exchange; rejects with an ApiError.
 */
export async function sendTutor(input: TutorSendInput, on: { thread?: (id: string) => void; text?: (delta: string) => void } = {}): Promise<TutorSent> {
  let sent: TutorSent | null = null;
  await readStream('/v1/me/tutor/messages', { method: 'POST', body: input }, ({ event, data }) => {
    const parsed = JSON.parse(data) as Record<string, unknown>;
    if (event === 'thread') on.thread?.(parsed.thread_id as string);
    else if (event === 'delta') on.text?.(parsed.text as string);
    else if (event === 'done') {
      sent = parsed as unknown as TutorSent;
      return 'stop';
    } else if (event === 'error') throw new ApiError(200, ((parsed.code as string) ?? 'unknown') as ErrorCode, (parsed.message as string) ?? 'Mako couldn’t answer.');
  });
  if (!sent) throw new ApiError(0, 'network', 'Mako’s answer was cut off. Try again.');
  return sent;
}

/** After a send: the day's allowance and the question's conversations change. */
export function useTutorRefresh() {
  const queryClient = useQueryClient();
  const person = usePerson();
  return () => queryClient.invalidateQueries({ queryKey: tutorKey(person) });
}
