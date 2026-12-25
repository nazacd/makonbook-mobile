import type { ChipTone } from '@/components/Chip.types';
import { mistakesLeft, type HomeworkProgress } from '@/lib/api/foundation';
import type { HomeworkCard, HomeworkCheckSummary } from '@/lib/homework/marks';
import { normalCase, parseClassName, roomNumber, teacherTitle } from '@/lib/groups';
import { schoolClock } from '@/lib/schedule';

// The homework check in words, the same in the list, on the cards and in a
// group's history.

export const checkTitle = (c: { group: { name: string } }) => teacherTitle(parseClassName(c.group.name));

export const nameOf = (p: { first_name: string; last_name: string }) => normalCase(`${p.first_name} ${p.last_name}`.trim());

export const teachersOf = (c: Pick<HomeworkCheckSummary, 'teachers'>) => (c.teachers ?? []).map((t) => normalCase(t.name)).join(', ');

/** "11", from "ROOM 11"; null when the schedule names none. */
export const roomOf = (c: Pick<HomeworkCheckSummary, 'room'>) => (c.room ? roomNumber(c.room) : null);

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Where a check stands, for its chip. */
export function checkStatus(c: HomeworkCheckSummary, open: boolean, marked: number, notDone: number, asked = c.students): { tone: ChipTone; text: string } {
  if (c.status === 'finished') return { tone: 'good', text: notDone > 0 ? `Finished, ${notDone} not done` : 'Finished, all done' };
  if (c.status === 'closed') return { tone: 'neutral', text: 'Not finished' };
  if (!open) return { tone: 'neutral', text: `Opens at ${schoolClock(Date.parse(c.opens_at))}` };
  return marked > 0 ? { tone: 'watch', text: `${marked} of ${asked} marked` } : { tone: 'primary', text: 'Open now' };
}

/** A lesson's app homework in a few words. */
export function progressLine(h: HomeworkProgress): string {
  if (h.done_in_app) return h.mistakes > 0 ? `All ${h.total} done, ${plural(h.mistakes, 'mistake')} revised` : `All ${h.total} done`;
  if (h.final === 0) return 'Not started';
  if (h.final < h.total) return `${h.final} of ${h.total} done`;
  const left = Math.max(1, mistakesLeft(h));
  return `All ${h.total} done, ${plural(left, 'mistake')} still to revise`;
}

export type Glance = {
  tone: Extract<ChipTone, 'good' | 'watch' | 'bad' | 'neutral'>;
  /** The one thing to read from a step away. */
  title: string;
  /** What is behind it, a line per lesson. */
  lines: { lesson: string; text: string; done: boolean }[];
  /** What the support teacher looks at instead of the app. */
  hint?: string;
};

/** What the app knows about a student's homework since the last check. */
export function glanceOf(card: HomeworkCard): Glance {
  if (!card.app) return { tone: 'neutral', title: 'Check the notebook', lines: [], hint: 'This group’s homework isn’t in the app.' };
  const owed = card.app.lessons.filter((l) => !l.taught_outside && l.homework.total > 0);
  const lines = owed.map((l) => ({ lesson: `Lesson ${l.lesson.number}`, text: progressLine(l.homework), done: l.homework.done_in_app }));
  if (card.app.done_in_app == null) return { tone: 'neutral', title: 'Check the notebook', lines, hint: 'No homework in the app for this lesson.' };
  if (card.app.done_in_app) return { tone: 'good', title: 'Done in the app', lines };
  const started = owed.some((l) => l.homework.final > 0);
  return { tone: started ? 'watch' : 'bad', title: started ? 'Partly done in the app' : 'Not started in the app', lines };
}
