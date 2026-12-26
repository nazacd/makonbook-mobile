import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/lib/api/client';

import { diaryOf, gradesOf, homeOf, teachersOf, type Legacy } from './legacy';
import { useParent, type SavedChild } from './session';
import type { Schemas } from '@/lib/api/types';
import type { ChildAttendance, ChildHomeworkCheck, ChildView } from './types';
import type { MyRating } from '@/lib/api/rating';

// The four pages of a parent's app, one light call each (the API's
// /v1/parent/home, grades, diary, teachers). They carry facts and codes; the
// sentences are the app's (./words).
//
// An API from before them answers 404: the same pages are then made from
// today's calls (./legacy), without what those don't know (a course grade,
// phone numbers): such a field is null or missing, never a zero.

export type Subject = Schemas['ParentSubject'];
export type PGroup = Schemas['ParentGroup'];
/** Two lessons of one group on one day are two: a row's key is the group, the day and `begin`. */
export type PLesson = Schemas['ParentLesson'];
export type LessonState = PLesson['state'];
export type PWeek = Schemas['ParentWeek'];
export type FiveKey = 'homework' | 'progress' | 'activity' | 'attendance' | 'behavior';
export type PExam = Schemas['ParentExam'];

export type PNews = Schemas['ParentNews'];
export type PHome = Pick<Schemas['ParentHome'], 'today' | 'lessons_today' | 'next_lesson' | 'news'>;

export type PCourse = Schemas['ParentCourseGrade'];
export type PPart = PCourse['parts'][number];
type InGrades = Schemas['ParentGrades'];
export type PSubject = Omit<InGrades['subjects'][number], 'course'> & { /** Null: an older API, which has no course grade. */ course: PCourse | null };
export type PGrades = Pick<InGrades, 'today' | 'month'> & { subjects: PSubject[] };

export type PDay = Schemas['ParentDay'];
export type PDiary = Schemas['ParentDiary'];

export type PTeachers = Schemas['ParentTeachers'];
export type PTeacher = PTeachers['teachers'][number];

/** Everything a child's pages show, not the settings: read again when a notification says something is new. */
export const isParentPage = (key: readonly unknown[]) => key[0] === 'parent' && (['home', 'grades', 'teachers', 'notifications', 'reports'].includes(String(key[2])) || String(key[2]).startsWith('diary/'));

type Call = ReturnType<typeof useParent>['call'];

const isOld = (e: unknown) => e instanceof ApiError && e.status === 404;

/** Today's calls, for an API without the pages. One it lacks as well (the homework checks) is simply empty. */
async function legacy(call: Call, kid: SavedChild): Promise<Legacy> {
  const orNone = <T,>(p: Promise<T>) => p.catch((e) => (isOld(e) ? null : Promise.reject(e)));
  const [view, attendance, rating, checks] = await Promise.all([
    call<ChildView>(kid, 'GET', '/v1/parent/child'),
    orNone(call<ChildAttendance>(kid, 'GET', '/v1/parent/attendance')),
    orNone(call<MyRating>(kid, 'GET', '/v1/parent/rating')),
    orNone(call<{ checks: ChildHomeworkCheck[] }>(kid, 'GET', '/v1/parent/homework-checks')),
  ]);
  return { groups: view.groups, attendance: attendance?.groups ?? [], rating, checks: checks?.checks ?? [], now: Date.now() };
}

/** One page: its own call, or what today's calls give for it. */
function usePage<T>(kid: SavedChild | undefined, name: string, path: string, old: (l: Legacy) => T) {
  const { call } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, name],
    enabled: !!kid,
    staleTime: 60_000,
    // Attendance and homework arrive while the app is open.
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      try {
        return await call<T>(kid!, 'GET', path);
      } catch (e) {
        if (!isOld(e)) throw e;
        return old(await legacy(call, kid!));
      }
    },
  });
}

export const useParentHome = (kid: SavedChild | undefined) => usePage<PHome>(kid, 'home', '/v1/parent/home', homeOf);
export const useParentGrades = (kid: SavedChild | undefined) => usePage<PGrades>(kid, 'grades', '/v1/parent/grades', gradesOf);
export const useParentDiary = (kid: SavedChild | undefined, month: string | null) => usePage<PDiary>(kid, `diary/${month ?? 'now'}`, `/v1/parent/diary${month ? `?month=${month}` : ''}`, (l) => diaryOf(l, month));
export const useParentTeachers = (kid: SavedChild | undefined) => usePage<PTeachers>(kid, 'teachers', '/v1/parent/teachers', teachersOf);
