import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { dueShort } from '@/lib/assignments/format';
import { parseClassName, teacherTitle } from '@/lib/groups';
import { formatDate, schoolClock, schoolDate } from '@/lib/schedule';
import type { HomeworkGroup, ImportState, PdfSet, SetQuestion, Subject } from '@/lib/sets/types';

export const SUBJECT: Record<Subject, string> = { math: 'Math', english: 'English' };
export const titleOfGroup = (name: string) => teacherTitle(parseClassName(name));
export const questions = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

/** "Mon, 11 Jan, 16:00": a deadline to agree with. */
export function deadline(iso: string): string {
  const at = Date.parse(iso);
  return `${formatDate(schoolDate(at))}, ${schoolClock(at)}`;
}

/** A set's second line. */
export function setLine(s: PdfSet, now: number): string {
  if (s.progress?.waiting) return s.progress.waiting === 'school' ? 'The school has to look at it first' : 'Takes longer than usual, goes on by itself';
  if (s.state === 'reading') return s.progress ? `${s.progress.text} · ${Math.round(s.progress.percent)}%` : 'Being read';
  if (s.state === 'failed') return 'Couldn’t be read';
  const used = s.given.times === 0 ? 'not given yet' : `given ${s.given.times === 1 ? 'once' : `${s.given.times} times`}${s.given.last_at ? `, last ${dueShort(s.given.last_at, now)}` : ''}`;
  return `${questions(s.questions)} · ${SUBJECT[s.subject]} · ${used}`;
}

/** What the last lesson's homework is, said plainly. "None" is only a fact, never a blame. */
export function lessonLine(g: HomeworkGroup): string {
  switch (g.lesson?.homework) {
    case 'paper':
      return 'Given on paper';
    case 'skipped':
      return 'No homework this time';
    case 'course':
      return 'The course’s own homework';
    default:
      return g.needs || g.lesson?.homework === 'none' ? 'No homework yet' : 'Nothing open';
  }
}

/** Whether a PDF can be chosen: also after a "no" to the AI, which is asked about again before anything is sent. */
export const canImport = (i: ImportState) => i.on || i.why_off === 'ai_not_allowed';

export function importOff(i: ImportState): string {
  switch (i.why_off) {
    case 'day_limit':
      return `You have sent ${i.per_day} PDFs today, the most for one day. Try again tomorrow.`;
    case 'month_limit':
      return 'The school has used up this month’s PDFs. Your saved sets still work.';
    default:
      return 'The school hasn’t switched on importing PDFs. Your saved sets still work.';
  }
}

export const megabytes = (bytes: number) => (bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1).replace(/\.0$/, '')} MB`);

/** A changed answer marks finished work again: when that can't be done, nothing is saved. */
export const markedError = (e: unknown): string => (e instanceof ApiError && e.code === 'marker_unavailable' ? 'Students’ finished work can’t be marked again right now, so nothing was changed. Try again in a minute.' : describeError(e));

/** Why a question needs a look. The server's sentence, or ours for the codes known here. */
export function whyWords(w: { code: string; text: string }): string {
  switch (w.code) {
    case 'picture':
      return w.text || 'See if the picture is right.';
    case 'no_answer':
      return 'No answer was found. Choose the right one.';
    default:
      return w.text || 'Please have a look at this one.';
  }
}

/** The answer as a teacher reads it. */
export const answerOf = (q: SetQuestion): string | null => q.answer ?? (q.type === 'mcq' ? q.correct : (q.accepted?.[0] ?? null));
/** Its number as printed in the PDF, where it isn't its place in the set. */
export const printedNumber = (q: SetQuestion): string | null => (q.label && q.label !== String(q.number) ? q.label : null);
/** A question the reading missed: only its place is here, and its page. */
export const isMissing = (q: SetQuestion) => isUnread(q) && !q.stem.trim();
/** Its text can't be read yet: it has to be typed first. */
export const isUnread = (q: SetQuestion) => q.state === 'to_check' && !q.edited && q.why.some((w) => w.code === 'unreadable');
