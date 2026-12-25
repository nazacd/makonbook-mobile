import type { Criterion, RatingRules } from '@/lib/api/rating';

// The weekly rating's shapes (the API's spec 29, "a rating a week"): teachers
// give each student five whole scores from 0 to 5, once a week. Written by
// hand from the settled contract until its branch is in api/openapi.yaml.

export type WeekState = 'open' | 'not_open' | 'closed' | 'no_lessons';

export type OpenWeek = { week: string; until: string; closes_on: string; closes_at: string; missing: number };
export type WeekGroup = { id: number; name: string; office: string; required: boolean; state: WeekState; lessons: string[]; opens_on: string | null; students: number; rated: number; due: number; missing: number };

/** GET /v1/teacher/rating/week: all the teacher's groups in a week. */
export type TeacherWeek = {
  /** False: a rating per lesson, as before. */
  on: boolean;
  weekly_from: string | null;
  week: string;
  until: string;
  this_week: string;
  state: WeekState;
  closes_on: string;
  closes_at: string;
  accepts_until: string;
  open_weeks: OpenWeek[];
  students: number;
  rated: number;
  due: number;
  /** Must be rated and aren't yet: the number to show. */
  missing: number;
  groups: WeekGroup[];
  rules: RatingRules;
};

export type Suggestion = { score: number; code: string; reason: string; facts: Record<string, number> };
export type WeekRating = Record<Criterion, number> & { grade: number; comment: string; teacher_name: string; given_at: string; updated_at: string };
export type NotDue = 'not_required' | 'no_lessons' | 'joined_late' | 'absent';

export type WeekStudent = {
  client_id: number;
  first_name: string;
  last_name: string;
  photo_url: string | null;
  due: boolean;
  not_due: NotDue | null;
  /** With `rating` null: a lesson's rating of the week counts. */
  rated: boolean;
  grade: number | null;
  rating: WeekRating | null;
  attendance: { date: string; state: 'present' | 'late' | 'absent' | null }[];
  lesson_ratings: { date: string; grade: number; teacher_name: string }[];
  last_week: (Record<Criterion, number> & { week: string; grade: number; mine: boolean }) | null;
  suggestions: Record<Criterion, Suggestion | null>;
};

/** GET /v1/teacher/groups/{id}/week-ratings: one group's week. */
export type WeekSheet = {
  group: { id: number; name: string };
  required: boolean;
  teachers: string[];
  week: string;
  until: string;
  state: WeekState;
  opens_on: string | null;
  closes_on: string;
  closes_at: string;
  accepts_until: string;
  lessons: string[];
  rated: number;
  due: number;
  missing: number;
  students: WeekStudent[];
};

export type WeekResult = { client_id: number; status: 'saved' | 'older' | 'refused'; code: string | null; message: string | null; rating: WeekRating | null };
export type WeekSaved = { week: string; state: WeekState; students: number; rated: number; due: number; missing: number; results: WeekResult[] };

/** GET /v1/me/rating and a parent's: a group's week as a grade 0 to 5. */
export type RatedWeek = Record<Criterion, number> & { week: string; until: string; group_id: number; group_name: string; grade: number; from: 'week' | 'lessons'; comment: string | null; teacher_name: string | null };
