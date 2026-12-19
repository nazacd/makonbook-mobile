import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePerson } from '@/lib/practice/hooks';

import { api } from './client';
import type { Schemas } from './types';

// Mid-term and final exams (the API's spec 35), on paper: the office sets
// them; after a sitting the examiners type and check each paper in the admin
// panel (D59: teachers no longer do, and the phone has no screen for it);
// publishing writes the results into the term grades and tells the students,
// who may ask once for a re-check. The API grades every paper and says what
// may be done when.
// Not the assignments' "exams" (spec 23, at /assigned/exams): these live at
// /term-exams. The web's api/termExams.ts, file for file.

export type StudentExam = Schemas['StudentExam'];
export type ExamResult = Schemas['ExamResult'];
export type ExamRef = Schemas['ExamRef'];
export type Mark = 'right' | 'wrong' | 'skipped';

export const KIND_LABEL: Record<ExamRef['kind'], string> = { monthly: 'Monthly exam', midterm: 'Mid-term exam', final: 'Final exam' };
export const SUBJECT_LABEL: Record<'english' | 'math', string> = { english: 'Reading and Writing', math: 'Math' };

/** "Math", "Math retake". */
export const sittingName = (s: { subject: 'english' | 'math'; retake: boolean }) => SUBJECT_LABEL[s.subject] + (s.retake ? ' retake' : '');

// Students -------------------------------------------------------------------

const mine = (person: string) => ['term-exams', person, 'mine'] as const;

export function useMyExams(enabled = true) {
  const person = usePerson();
  return useQuery({ queryKey: mine(person), enabled, queryFn: async () => (await api.GET('/v1/me/exams')).exams });
}

export function useMyExam(seat: number) {
  const person = usePerson();
  return useQuery({ queryKey: [...mine(person), seat], enabled: seat > 0, queryFn: () => api.GET('/v1/me/exams/{id}', { params: { path: { id: seat } } }) });
}

/** Asks for a re-check of a published paper (once, within the days the API allows). */
export function useAskRecheck(seat: number) {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => api.POST('/v1/me/exams/{id}/appeal', { params: { path: { id: seat } }, body: { reason } }),
    onSuccess: (exam) => {
      queryClient.setQueryData([...mine(person), seat], exam);
      void queryClient.invalidateQueries({ queryKey: mine(person), exact: true });
    },
  });
}
