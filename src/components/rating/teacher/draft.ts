import { CRITERIA, type Criterion, type RatingSheet, type SheetStudent } from '@/lib/api/rating';

// A lesson's scores while the teacher gives them (the web's Sheet, its Row and
// Draft): nothing is sent until Save, so what was tapped lives here. One
// unsaved lesson is also kept outside the screen (`kept`), so leaving Rating
// and coming back, or looking at the board in between, loses nothing.

export type Row = Record<Criterion, number | null> & { comment: string };
export type Draft = Record<number, Row>;

export const EMPTY: Row = { homework: null, progress: null, activity: null, attendance: null, behavior: null, comment: '' };

/** The five things in the teacher's words: the web's CRITERIA. */
export const WORDS: Record<Criterion, { label: string; about: string }> = {
  homework: { label: 'Homework', about: 'Done, on time and with care' },
  progress: { label: 'Progress', about: 'Getting better from lesson to lesson' },
  activity: { label: 'Activity', about: 'Taking part in the lesson' },
  attendance: { label: 'Attendance', about: 'There, and on time' },
  behavior: { label: 'Behavior', about: 'Focus and respect in class' },
};

/** What the app's attendance suggests for the attendance score. */
export const SUGGEST: Record<string, number> = { present: 10, late: 7, absent: 0 };
export const ATTENDANCE: Record<string, { label: string; tone: 'good' | 'watch' | 'bad' }> = { present: { label: 'Present', tone: 'good' }, late: { label: 'Late', tone: 'watch' }, absent: { label: 'Absent', tone: 'bad' } };

export const rowOf = (s: SheetStudent): Row => (s.rating ? { homework: s.rating.homework, progress: s.rating.progress, activity: s.rating.activity, attendance: s.rating.attendance, behavior: s.rating.behavior, comment: s.rating.comment } : EMPTY);
export const draftOf = (sheet: RatingSheet): Draft => Object.fromEntries(sheet.students.map((s) => [s.client_id, rowOf(s)]));
export const complete = (r: Row) => CRITERIA.every((c) => r[c] != null);
export const scored = (r: Row) => CRITERIA.filter((c) => r[c] != null).length;
export const touched = (r: Row) => CRITERIA.some((c) => r[c] != null) || r.comment.trim() !== '';
export const same = (a: Row, b: Row) => CRITERIA.every((c) => a[c] === b[c]) && a.comment.trim() === b.comment.trim();
export const meanOf = (r: Row) => (complete(r) ? CRITERIA.reduce((n, c) => n + r[c]!, 0) / 5 : null);
/** To the nearest half, inside 0 to 10. */
export const snap = (n: number) => Math.max(0, Math.min(10, Math.round(n * 2) / 2));

/** All five at once; attendance from the app where it was taken. */
export const allFive = (s: SheetStudent, value: number, into: Draft): Draft => ({
  ...into,
  [s.client_id]: { ...(into[s.client_id] ?? EMPTY), homework: value, progress: value, activity: value, behavior: value, attendance: s.attendance ? (SUGGEST[s.attendance] ?? value) : value },
});

/** The one score all of a row's four (attendance aside) share, if they do. */
export const uniformOf = (r: Row) => (complete(r) && CRITERIA.every((c) => c === 'attendance' || r[c] === r.homework) ? r.homework : null);

// The unsaved lesson, kept while the app runs ---------------------------------

type Kept = { owner: string; group: number; date: string; draft: Draft };
let kept: Kept | null = null;

/** The lesson this person left with scores not saved, if any. */
export const keptDraft = (owner: string) => (kept && kept.owner === owner ? kept : null);
/** Keeps a lesson's unsaved scores, or forgets them (null). */
export function keepDraft(next: Kept | null) {
  kept = next;
}

/** The kept scores laid over a sheet from the server: only its own students, only when the lesson is the kept one. */
export function startDraft(sheet: RatingSheet, owner: string, group: number): Draft {
  const fresh = draftOf(sheet);
  const k = keptDraft(owner);
  if (!k || !sheet.editable || k.group !== group || k.date !== sheet.date) return fresh;
  for (const s of sheet.students) if (k.draft[s.client_id]) fresh[s.client_id] = k.draft[s.client_id]!;
  return fresh;
}
