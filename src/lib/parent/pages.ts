import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/lib/api/client';

import { diaryOf, gradesOf, homeOf, teachersOf, type Legacy } from './legacy';
import { useParent, type SavedChild } from './session';
import type { ChildAttendance, ChildHomeworkCheck, ChildView } from './types';
import type { MyRating } from '@/lib/api/rating';

// The four pages of a parent's app, one light call each (the API's
// /v1/parent/home, grades, diary, teachers). They carry facts and codes; the
// sentences are the app's (./words). Typed by hand from the settled contract
// until its branch is in api/openapi.yaml.
//
// An API from before them answers 404: the same pages are then made from
// today's calls (./legacy), without what those don't know (a course grade,
// phone numbers): such a field is null or missing, never a zero.

export type Subject = 'math' | 'english' | null;
export type PGroup = { id: number; name: string };
export type LessonState = 'planned' | 'waiting' | 'present' | 'late' | 'absent' | 'not_recorded';
export type PLesson = {
  group: PGroup;
  subject: Subject;
  /** The school's day. */
  date: string;
  begin: string | null;
  end: string | null;
  starts_at: string | null;
  ends_at: string | null;
  room: string;
  state: LessonState;
  /** Null: not checked, not decided yet, or the child was absent. */
  homework: 'done' | 'not_done' | null;
};
export type FiveKey = 'homework' | 'progress' | 'activity' | 'attendance' | 'behavior';
export type PWeek = Record<FiveKey, number | null> & { week: string; until: string; given_on: string | null; group: PGroup; subject: Subject; grade: number | null; from: 'week' | 'lessons'; comment: string | null; teacher_name: string | null };
export type PExam = { exam_id: string | null; kind: 'monthly' | 'midterm' | 'final'; title: string; date: string; group: PGroup; subject: Subject; status: 'checked' | 'by_hand' | 'absent' | 'late' | 'annulled'; score: number | null; maximum: number | null; percent: number | null; grade: number | null };

export type PNews = { kind: 'lesson' | 'week' | 'exam'; attention: boolean; date: string; open: string | null; lesson: PLesson | null; week: PWeek | null; exam: PExam | null };
export type PHome = { today: string; lessons_today: PLesson[]; next_lesson: PLesson | null; news: PNews[] };

export type PPart = { part: 'teachers' | 'monthly' | 'midterm' | 'final'; grade: number | null; percent: number | null; weight: number; count: number };
export type PCourse = { grade: number | null; so_far: boolean; from: string | null; to: string | null; parts: PPart[] };
export type PSubject = { subject: Subject; group: PGroup; now: boolean; /** Null: an older API, which has no course grade. */ course: PCourse | null; weeks: PWeek[]; exams: PExam[]; earlier: PCourse[] };
export type PGrades = { subjects: PSubject[]; month: { month: string; grade: number | null; place: number | null; of: number } | null };

export type PDay = { date: string; lessons: PLesson[] };
export type PDiary = { month: string; months: string[]; today: string; summary: { lessons: number; came: number; late: number; absent: number; homework_done: number; homework_not_done: number }; days: PDay[]; coming: PDay[] };

export type PTeacher = { id: number; name: string; photo_url: string | null; phone: string | null; telegram: string | null; groups: (PGroup & { subject: Subject })[] };
export type PTeachers = { teachers: PTeacher[]; support_teachers: { id: number; name: string; photo_url: string | null; groups: (PGroup & { subject: Subject })[] }[]; school: { phone: string | null } };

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
