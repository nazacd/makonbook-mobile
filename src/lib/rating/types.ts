import type { ResponseOf } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';

// The weekly rating's shapes (the API's spec 29.12): teachers give each
// student five whole scores from 0 to 5, once a week.

export type WeekState = Schemas['WeekState'];
/** Why a week isn't counted in a group: nothing is due then, and nobody is fined. */
export type NotCounted = NonNullable<Schemas['WeekNotCounted']>;

/** GET /v1/teacher/rating/week: all the teacher's groups in a week. `on` false: a rating per lesson, as before. `missing`: must be rated and aren't yet, the number to show. */
export type TeacherWeek = Schemas['TeacherRatingWeek'];
export type OpenWeek = TeacherWeek['open_weeks'][number];
/** `pays` false: a stand-in, who rates like anybody but whom the fine isn't for: never show them one. */
export type WeekGroup = TeacherWeek['groups'][number];

export type Suggestion = NonNullable<Schemas['RatingSuggestion']>;
export type WeekRating = Schemas['WeekRating'];

/** GET /v1/teacher/groups/{id}/week-ratings: one group's week. */
export type WeekSheet = Schemas['WeekRatingSheet'];
/** `rated` with `rating` null: a lesson's rating of the week counts. */
export type WeekStudent = WeekSheet['students'][number];

/** What saving answers. `older` with no rating: what was newer was a rating taken back since. */
export type WeekSaved = Schemas['WeekRatingsSaved'];

/** GET /v1/me/rating and a parent's: a group's week as a grade 0 to 5. */
export type RatedWeek = NonNullable<ResponseOf<'/v1/me/rating', 'get'>['weeks']>[number];
