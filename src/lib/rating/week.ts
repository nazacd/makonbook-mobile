import { CRITERIA, type Criterion } from '@/lib/api/rating';

import { gradeOf, type RatingQueue, type WeekScores } from './queue';
import type { NotCounted, Suggestion, TeacherWeek, WeekSheet, WeekStudent } from './types';

// A group's week as the teacher goes through it: what the server has, what
// this phone gave since, and the scores on a card that isn't passed yet. A
// student is rated only once their card was passed: a suggestion is a
// proposal on a card, never a rating.

/** A student with what waits on this phone over what the server has. */
export type Rated = WeekStudent & { scores: WeekScores | null; comment: string; /** Given here, not at the school yet. */ unsent: boolean; missing: boolean };

export function studentsOf(sheet: WeekSheet, queue: RatingQueue): Rated[] {
  const mine = new Map(queue.waiting.filter((w) => w.group === sheet.group.id && w.week === sheet.week).map((w) => [w.client, w]));
  return sheet.students.map((s) => {
    const w = mine.get(s.client_id);
    const scores = w ? w.scores : s.rating ? (Object.fromEntries(CRITERIA.map((c) => [c, s.rating![c]])) as WeekScores) : null;
    return { ...s, scores, comment: w?.comment ?? s.rating?.comment ?? '', unsent: !!w, rated: s.rated || !!w, grade: w ? gradeOf(w.scores) : s.grade, missing: s.due && !s.rated && !w };
  });
}

/** The group's students still to rate, by the server's count less what waits here. */
export const missingIn = (g: { id: number; missing: number }, week: string, queue: RatingQueue): number => Math.max(0, g.missing - queue.waiting.filter((w) => w.group === g.id && w.week === week && w.missing).length);

/** The groups with someone still to rate, as the API orders them. */
export const groupsLeft = (t: TeacherWeek, queue: RatingQueue) => t.groups.filter((g) => g.state === 'open').map((g) => ({ ...g, missing: missingIn(g, t.week, queue) })).filter((g) => g.missing > 0);

// --- A card's scores ---

/** Where a score on a card comes from: the teacher, "everyone", an earlier rating, or a suggestion. */
export type From = 'teacher' | 'everyone' | 'saved' | 'suggested';
export type Cell = { score: number; from: From } | null;
export type Scores = Partial<Record<Criterion, number>>;

/** What the teacher tapped on cards not passed yet, and the scores for everyone; kept while the app runs, so looking elsewhere loses nothing. */
export type GroupDraft = { cards: Record<number, { scores: Scores; comment?: string }>; everyone: Scores; /** `everyone` before each change, to take it back. */ undo: Scores[] };
const NONE: GroupDraft = { cards: {}, everyone: {}, undo: [] };
const drafts = new Map<string, GroupDraft>();
const draftKey = (person: string, group: number, week: string) => `${person}|${group}|${week}`;
export const keptDraft = (person: string, group: number, week: string): GroupDraft => drafts.get(draftKey(person, group, week)) ?? NONE;
export const keepDraft = (person: string, group: number, week: string, d: GroupDraft) => void drafts.set(draftKey(person, group, week), d);
export const dropDrafts = () => drafts.clear();

/** The five scores a card shows. "Everyone" goes over suggestions, never over what the teacher chose or saved. No data: null, never a 0. */
export function cellsOf(s: Rated, d: GroupDraft): Record<Criterion, Cell> {
  const own = d.cards[s.client_id]?.scores ?? {};
  return Object.fromEntries(
    CRITERIA.map((c): [Criterion, Cell] => {
      if (own[c] != null) return [c, { score: own[c]!, from: 'teacher' }];
      if (s.scores) return [c, { score: s.scores[c], from: 'saved' }];
      if (d.everyone[c] != null && !s.rated) return [c, { score: d.everyone[c]!, from: 'everyone' }];
      const sug = s.suggestions[c];
      return [c, sug ? { score: sug.score, from: 'suggested' } : null];
    }),
  ) as Record<Criterion, Cell>;
}

/** The first score still to choose. */
export const firstEmpty = (cells: Record<Criterion, Cell>): Criterion | null => CRITERIA.find((c) => cells[c] == null) ?? null;

/** Why a score is suggested, in a few words. */
export function reasonOf(s: Suggestion): string {
  const f = s.facts;
  switch (s.code) {
    case 'attendance':
      return `${f.came === f.lessons ? (f.lessons === 1 ? 'Came to the lesson' : f.lessons === 2 ? 'Both lessons' : `All ${f.lessons} lessons`) : `${f.came} of ${f.lessons} lessons`}${f.late ? `, ${f.late === 1 ? 'late once' : `late ${f.late} times`}` : ''}`;
    case 'homework_checks':
      return `${f.done} of ${f.checks} checks done`;
    case 'homework_app':
      return `${f.exercises_done} of ${f.exercises} in the app`;
    case 'level_check':
      return `Level check ${f.percent}%`;
    case 'homework_answers':
      return `${f.right} of ${f.answers} right`;
    case 'last_rating':
      return 'Your last score';
  }
  return s.reason;
}

const WHY_NOT_DUE: Record<string, string> = { no_lessons: 'No lessons this week', joined_late: 'Joined at the end of the week', absent: 'Absent all week' };
/** Nobody in the group must be rated, but the teacher may: they go through it like any other. */
export const mayRate = (s: Pick<WeekStudent, 'not_due'>) => s.not_due === 'not_required' || s.not_due === 'not_counted';
/** Why one student needn't be rated; null when they must, or when it is the whole group. */
export const whyNotDue = (s: Pick<WeekStudent, 'due' | 'not_due'>): string | null => (s.due || !s.not_due || mayRate(s) ? null : (WHY_NOT_DUE[s.not_due] ?? 'Needn’t be rated'));
/** A week that isn't counted, in a short line. */
export const notCountedWords = (n: NotCounted | string) => (n === 'week_off' ? 'A week off: nothing is due' : 'This week isn’t counted: nothing is due');

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const at = (date: string) => new Date(`${date}T00:00:00Z`);
/** "Sunday, 23:59": the end of the last day. */
export const untilWords = (closesOn: string) => `${DAYS[at(closesOn).getUTCDay()]}, 23:59`;
/** "4 to 10 Jan", "28 Dec to 3 Jan". */
export function weekWords(week: string, until: string): string {
  const a = at(week);
  const b = at(until);
  return `${a.getUTCDate()}${a.getUTCMonth() === b.getUTCMonth() ? '' : ` ${MONTHS[a.getUTCMonth()]}`} to ${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`;
}
