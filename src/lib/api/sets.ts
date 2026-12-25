import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import type { CheckAnswer, CheckStep, GiveHomework, GiveInput, GiveResult, HomeworkGroup, PageImage, PdfSet, QuestionEdit, QuestionSaved, SetQuestions } from '@/lib/sets/types';
import { draftNow, subscribeUploads, uploadsNow } from '@/lib/sets/upload';

import { ApiError, request } from './client';
import { supportOnly, useMe } from './queries';

// Teachers' own homework: the groups and what they were given, the sets read
// from a teacher's PDFs, checking and giving them. Not in api/openapi.yaml
// yet, so the calls are typed by hand (lib/sets/types). An older API answers
// 404, and someone who teaches no group 403: then none of it shows.

const base = '/v1/teacher/homework';
const root = ['teacher-homework'] as const;
/** Picture links work for some hours: what holds them is read again before. */
const PICTURES_MS = 60 * 60_000;

/** An older API, or not a teacher of any group. Anything else (no connection) may pass. */
export const isNotHere = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 403);

/** The homework screen, the reminder's and the "give" sheet: groups, last sets, the limits of an import. `on` false: hide it all. */
export function useHomework({ group, set }: { group?: number; set?: string } = {}) {
  const qc = useQueryClient();
  const me = useMe().data;
  const teacher = me?.kind === 'teacher' && !supportOnly(me);
  const query = [group ? `group_id=${group}` : '', set ? `set_id=${set}` : ''].filter(Boolean).join('&');
  const q = useQuery({
    queryKey: [...root, 'groups', group ?? null, set ?? null],
    enabled: teacher,
    staleTime: 30_000,
    // The "give" sheet asks again with its set: until then the groups are there as they were.
    placeholderData: () => (set ? (qc.getQueryData<GiveHomework>([...root, 'groups', group ?? null, null]) ?? qc.getQueryData<GiveHomework>([...root, 'groups', null, null])) : undefined),
    retry: (n, e) => !isNotHere(e) && n < 2,
    // A PDF being read, or a lesson that ends: without a press.
    refetchInterval: (x) => (x.state.data?.sets.some((s) => s.state === 'reading') ? 10_000 : 5 * 60_000),
    queryFn: () => request<GiveHomework>('GET', `${base}${query ? `?${query}` : ''}`),
  });
  return { q, on: teacher && q.isSuccess, off: !teacher || (q.isError && !q.data && isNotHere(q.error)) };
}

const reload = (qc: QueryClient) => void qc.invalidateQueries({ queryKey: root });
export function useReloadHomework() {
  const qc = useQueryClient();
  return () => reload(qc);
}

const PAGE = 50;
/** A teacher's saved sets, last used first (as far as they are loaded: the server sends the newest first). */
export function useSets(q: string, archived: boolean) {
  const query = useInfiniteQuery({
    queryKey: [...root, 'sets', q, archived],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => request<{ sets: PdfSet[]; total: number }>('GET', `${base}/sets?q=${encodeURIComponent(q)}&archived=${archived}&offset=${pageParam}&limit=${PAGE}`),
    getNextPageParam: (last, all) => (all.reduce((n, p) => n + p.sets.length, 0) < last.total && last.sets.length > 0 ? all.reduce((n, p) => n + p.sets.length, 0) : undefined),
  });
  const seen = new Set<string>();
  const sets = (query.data?.pages ?? [])
    .flatMap((p) => p.sets)
    .filter((s) => !seen.has(s.id) && seen.add(s.id))
    .sort((a, b) => usedAt(b).localeCompare(usedAt(a)));
  return { query, sets, total: query.data?.pages.at(-1)?.total ?? 0 };
}
export const usedAt = (s: PdfSet) => s.given.last_at ?? s.created_at;

const setKey = (id: string) => [...root, 'set', id] as const;
export function useSet(id: string) {
  return useQuery({
    queryKey: setKey(id),
    enabled: id !== '',
    retry: (n, e) => !isNotHere(e) && n < 2,
    refetchInterval: (x) => (x.state.data?.state === 'reading' ? 5000 : false),
    queryFn: () => request<PdfSet>('GET', `${base}/sets/${id}`),
  });
}

export function useSetQuestions(id: string, enabled = true) {
  return useQuery({ queryKey: [...root, 'questions', id], enabled, staleTime: PICTURES_MS, queryFn: () => request<SetQuestions>('GET', `${base}/sets/${id}/questions`) });
}

export function usePage(id: string, page: number | null) {
  return useQuery({ queryKey: [...root, 'page', id, page], enabled: page != null, staleTime: PICTURES_MS, queryFn: () => request<PageImage>('GET', `${base}/sets/${id}/pages/${page}`) });
}

export const setFile = (id: string) => request<{ url: string; name: string; pages: number; expires_at: string }>('GET', `${base}/sets/${id}/file`);

/** Rename, archive, take out of the archive. */
export function useChangeSet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...change }: { id: string; title?: string; archived?: boolean }) => request<PdfSet>('PATCH', `${base}/sets/${id}`, change),
    onSuccess: (s) => {
      qc.setQueryData(setKey(s.id), s);
      reload(qc);
    },
  });
}

export function useDeleteSet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => request<void>('DELETE', `${base}/sets/${id}`),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: setKey(id) });
      void qc.invalidateQueries({ queryKey: [...root, 'groups'] });
      void qc.invalidateQueries({ queryKey: [...root, 'sets'] });
    },
  });
}

export function useRetrySet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => request<PdfSet>('POST', `${base}/sets/${id}/retry`),
    onSuccess: (s) => {
      qc.setQueryData(setKey(s.id), s);
      reload(qc);
    },
  });
}

// --- Checking ---

/** The next question to look at. Never cached: every answer brings the one after it. */
export const nextToCheck = (id: string, after?: number) => request<CheckStep>('GET', `${base}/sets/${id}/check${after ? `?after=${after}` : ''}`);
export const checkQuestion = (id: string, question: string, answer: CheckAnswer) => request<CheckStep>('POST', `${base}/sets/${id}/questions/${question}/check`, answer);
export const saveQuestion = (id: string, question: string, edit: QuestionEdit) => request<QuestionSaved>('PATCH', `${base}/sets/${id}/questions/${question}`, edit);
export type Crop = { key: string | null; page: number; x0: number; y0: number; x1: number; y1: number };
export const cropFigure = (id: string, question: string, crop: Crop) => request<QuestionSaved>('POST', `${base}/sets/${id}/questions/${question}/figures/crop`, crop, undefined, { timeoutMs: 40_000 });

// --- Giving ---

export function useGive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: GiveInput) => request<{ results: GiveResult[] }>('POST', `${base}/give`, body, undefined, { timeoutMs: 40_000 }),
    onSuccess: () => {
      reload(qc);
      void qc.invalidateQueries({ queryKey: ['assignments', 'teacher'] });
    },
  });
}

/** "Given on paper", "No homework this time"; null takes it back. */
export function useLessonAnswer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ group, day, answer }: { group: number; day: string; answer: 'paper' | 'skipped' | null }) => request<HomeworkGroup>('PUT', `${base}/lessons/${group}/${day}`, { answer }),
    onSuccess: (g) => {
      qc.setQueriesData<GiveHomework>({ queryKey: [...root, 'groups'] }, (d) => d && { ...d, groups: d.groups.map((x) => (x.id === g.id ? { ...x, ...g, had_set_at: x.had_set_at } : x)) });
      void qc.invalidateQueries({ queryKey: [...root, 'groups'], refetchType: 'none' });
    },
  });
}

// --- What this phone is sending ---

export const useUploads = () => useSyncExternalStore(subscribeUploads, uploadsNow, uploadsNow);
export const useDraft = () => useSyncExternalStore(subscribeUploads, draftNow, draftNow);
