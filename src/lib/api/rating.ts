import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePerson } from '@/lib/practice/hooks';

import { api, type ResponseOf } from './client';
import type { Schemas } from './types';

// The teachers' rating (the API's spec 29): teachers rate each lesson on five
// things; a month of ratings gives every student a figure and, with enough of
// them, a place on the school's board. All of it is computed by the API,
// which also tells the rules (`rules`): nothing here repeats them. With the
// term grades (spec 30). The web's api/rating.ts, file for file.

export type MyRating = Schemas['MyRating'];
export type RatingRules = Schemas['RatingRules'];
export type RatingScores = Schemas['RatingScores'];
export type RatingBoardRow = Schemas['RatingBoardRow'];
export type RatingGroup = Schemas['RatingGroup'];
export type RatingEntry = MyRating['history'][number];
export type TermGrade = Schemas['TermGrade'];
export type RatingSheet = Schemas['RatingSheet'];
export type SheetStudent = RatingSheet['students'][number];
export type MissedRatings = ResponseOf<'/v1/teacher/rating/missed', 'get'>;
export type MissedRating = MissedRatings['items'][number];

export type Criterion = keyof RatingScores;
/** The five things, in the order they are shown. Their words are the screen's (a parent reads them in their language). */
export const CRITERIA: Criterion[] = ['homework', 'progress', 'activity', 'attendance', 'behavior'];

/** 8.5, 9, 7.25: a figure without trailing zeros. */
export const points = (n: number) => String(Math.round(n * 100) / 100);

export function useMyRating(month: string | null, enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: ['rating', person, 'mine', month],
    enabled,
    placeholderData: (prev) => prev,
    queryFn: () => api.GET('/v1/me/rating', { params: { query: month ? { month } : {} } }),
  });
}

// Teachers --------------------------------------------------------------------
// A lesson is one sheet: the group's students, five scores each, saved
// together. Some lessons must be rated (spec 29.7); what was due and not given
// is a fine, which the teacher sees and the office decides (29.8).

/** "December 2026" from "2026-12". */
export const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "5,000 UZS". */
export const uzs = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} UZS`;

/** The school's board of a month, as a teacher sees it (nobody on it is "me"). */
export function useRatingBoard(month: string | null, enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: ['rating', person, 'board', month],
    enabled,
    placeholderData: (prev) => prev,
    queryFn: () => api.GET('/v1/teacher/rating/board', { params: { query: month ? { month } : {} } }),
  });
}

/** The teacher's own fines for ratings that were due and not given (spec 29.8). */
export function useMissedRatings(month: string | null, enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: ['rating', person, 'missed', month],
    enabled,
    placeholderData: (prev) => prev,
    queryFn: () => api.GET('/v1/teacher/rating/missed', { params: { query: month ? { month } : {} } }),
  });
}

const sheetKey = (person: string, group: number, date: string | null) => ['rating', person, 'sheet', group, date] as const;

/** A group's lesson to rate; without a date, today's. */
export function useRatingSheet(group: number | null, date: string | null) {
  const person = usePerson();
  return useQuery({
    queryKey: sheetKey(person, group ?? 0, date),
    enabled: group != null,
    queryFn: () => api.GET('/v1/teacher/groups/{id}/ratings', { params: { path: { id: group! }, query: date ? { date } : {} } }),
  });
}

export type RatingInput = RatingScores & { client_id: number; comment: string };

/** Saves a lesson's ratings; the answer is the sheet as it is now. */
export function useSaveRatings(group: number, date: string) {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ratings: RatingInput[]) => api.PUT('/v1/teacher/groups/{id}/ratings/{date}', { params: { path: { id: group, date } }, body: { ratings } }),
    onSuccess: (sheet) => {
      queryClient.setQueryData(sheetKey(person, group, date), sheet);
      // Today's sheet without a date is the day strip's frame: what is still due comes from it.
      void queryClient.invalidateQueries({ queryKey: sheetKey(person, group, null), exact: true });
      void queryClient.invalidateQueries({ queryKey: ['rating', person, 'board'] });
    },
  });
}

/** Takes one student's rating back. */
export function useRemoveRating(group: number, date: string) {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (client_id: number) => api.DELETE('/v1/teacher/groups/{id}/ratings/{date}/{client_id}', { params: { path: { id: group, date, client_id } } }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['rating', person] }),
  });
}
