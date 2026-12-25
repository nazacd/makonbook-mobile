import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

import { usePerson } from '@/lib/practice/hooks';
import { kick, onAnswer, queueOf, resume, subscribe, type RatingQueue } from '@/lib/rating/queue';
import type { TeacherWeek, WeekSaved, WeekSheet } from '@/lib/rating/types';

import { api, ApiError } from './client';

// The weekly rating's reads. What the server last said is also kept on the
// phone (for the week it is about, until signing out), so a teacher without a
// connection can still open a group and rate it; what they give waits in
// lib/rating/queue.

const root = '@makonbook/rating-kept/';
const weekKey = (person: string, week: string | null) => ['rating', person, 'week', week] as const;
const sheetKey = (person: string, group: number, week: string) => ['rating', person, 'week-sheet', group, week] as const;

/** The answer, or without a connection the last one this phone has. */
async function readOrKept<T>(person: string, name: string, read: () => Promise<T>): Promise<T> {
  const key = `${root}${person}/${name}`;
  try {
    const fresh = await read();
    void AsyncStorage.setItem(key, JSON.stringify(fresh)).catch(() => {});
    return fresh;
  } catch (e) {
    if (!(e instanceof ApiError) || !e.transient) throw e;
    const raw = await AsyncStorage.getItem(key).catch(() => null);
    if (!raw) throw e;
    return JSON.parse(raw) as T;
  }
}

/** A sheet with what the server answered to a save. */
function sheetWith(s: WeekSheet, a: WeekSaved): WeekSheet {
  const by = new Map(a.results.map((r) => [r.client_id, r]));
  const student = (x: WeekSheet['students'][number]) => {
    const r = by.get(x.client_id);
    if (r?.rating) return { ...x, rating: r.rating, rated: true, grade: r.rating.grade };
    // Taken back since: theirs is gone too (a lesson's rating, if there is one, counts again when the sheet is read).
    if (r?.status === 'older') return { ...x, rating: null, rated: x.lesson_ratings.length > 0, grade: null };
    return x;
  };
  return { ...s, state: a.state, rated: a.rated, due: a.due, missing: a.missing, students: s.students.map(student) };
}

/** The overview with it. */
function weekWith(t: TeacherWeek, group: number, a: WeekSaved): TeacherWeek {
  const g = t.week === a.week ? t.groups.find((x) => x.id === group) : undefined;
  if (!g) return t;
  const fewer = g.missing - a.missing;
  return { ...t, missing: t.missing - fewer, rated: t.rated + a.rated - g.rated, open_weeks: t.open_weeks.map((w) => (w.week === a.week ? { ...w, missing: w.missing - fewer } : w)), groups: t.groups.map((x) => (x.id === group ? { ...x, state: a.state, rated: a.rated, due: a.due, missing: a.missing } : x)) };
}

// What this phone keeps follows the answers too: opened later without a
// connection, a student who is rated must not look as if they weren't.
let keeping = Promise.resolve();
async function rewrite<T>(key: string, change: (kept: T) => T) {
  const raw = await AsyncStorage.getItem(key);
  if (raw) await AsyncStorage.setItem(key, JSON.stringify(change(JSON.parse(raw) as T)));
}
onAnswer((person, group, answer) => {
  keeping = keeping
    .then(() => rewrite<WeekSheet>(`${root}${person}/sheet/${group}/${answer.week}`, (s) => sheetWith(s, answer)))
    .then(() => Promise.all(['now', answer.week].map((w) => rewrite<TeacherWeek>(`${root}${person}/week/${w}`, (t) => weekWith(t, group, answer)))))
    .then(() => {})
    .catch(() => {});
});

/** Signed out: names and photos of students don't stay on the phone. */
export async function forgetWeeks(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(root));
    if (keys.length > 0) await AsyncStorage.multiRemove(keys);
  } catch {
    // The next sign-out tries again.
  }
}

/**
 * All the teacher's groups in a week (null: this one). `on` false, or an older
 * API's 404 (`off`): ratings are per lesson. Asked again now and then: it
 * changes at midnight.
 */
export function useTeacherWeek(week: string | null = null, enabled = true) {
  const person = usePerson();
  const q = useQuery({
    queryKey: weekKey(person, week),
    enabled: enabled && person.startsWith('teacher-'),
    retry: false,
    refetchInterval: 5 * 60_000,
    queryFn: () => readOrKept(person, `week/${week ?? 'now'}`, () => api.GET('/v1/teacher/rating/week', { params: { query: week ? { week } : {} } })),
  });
  return { q, on: q.data?.on === true, off: q.data ? !q.data.on : q.isError };
}

export function useReloadWeek() {
  const person = usePerson();
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ['rating', person, 'week'] });
}

export function useWeekSheet(group: number, week: string) {
  const person = usePerson();
  return useQuery({
    queryKey: sheetKey(person, group, week),
    enabled: week !== '',
    retry: false,
    queryFn: () => readOrKept(person, `sheet/${group}/${week}`, () => api.GET('/v1/teacher/groups/{id}/week-ratings', { params: { path: { id: group }, query: { week } } })),
  });
}

/** What this person gave and the server hasn't got yet, sent on as long as the app is open; the sheets follow its answers. */
export function useRatingQueue(): RatingQueue {
  const person = usePerson();
  const queryClient = useQueryClient();
  const get = () => queueOf(person);
  const queue = useSyncExternalStore(subscribe, get, get);
  useEffect(() => {
    if (person.startsWith('teacher-')) void resume(person);
  }, [person]);
  useEffect(
    () =>
      onAnswer((who, group, answer) => {
        if (who !== person) return;
        queryClient.setQueryData<WeekSheet>(sheetKey(person, group, answer.week), (s) => s && sheetWith(s, answer));
        // The overview follows at once, so its count never jumps back while it is read again.
        queryClient.setQueriesData<TeacherWeek>({ queryKey: ['rating', person, 'week'] }, (t) => t && weekWith(t, group, answer));
        for (const part of ['board', 'missed']) void queryClient.invalidateQueries({ queryKey: ['rating', person, part], refetchType: 'none' });
      }),
    [person, queryClient],
  );
  return queue;
}

/** Read from the server again: the connection is back, so what waits goes now. */
export function useKickOn(at: number) {
  useEffect(() => {
    if (at > 0) kick();
  }, [at]);
}
