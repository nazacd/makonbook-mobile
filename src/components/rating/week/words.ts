import type { Note } from '@/lib/rating/queue';
import { normalCase, parseClassName, teacherTitle } from '@/lib/groups';

export const titleOf = (g: { name: string }) => teacherTitle(parseClassName(g.name));
export const fullName = (s: { first_name: string; last_name: string }) => normalCase(`${s.first_name} ${s.last_name}`);
export const students = (n: number) => `${n} ${n === 1 ? 'student' : 'students'}`;

/** What happened to a rating that didn't end as the teacher meant. */
export function noteWords(n: Note, name: string): string {
  if (n.kind === 'older') return `${name}: another teacher rated after you, so their rating stays.`;
  if (n.kind === 'taken_back') return `${name}: the rating was taken back after yours, so yours isn’t kept. Rate again if it should be.`;
  if (n.kind === 'aside') return `${name}: this rating didn’t save yet. It is kept on this phone and tried again; if it stays so, tell the office.`;
  switch (n.code) {
    case 'rating_closed':
      return `${name}: the week had closed before your rating reached us.`;
    case 'not_in_group':
      return `${name} isn’t in this group any more, so there is nothing to rate.`;
    case 'not_open':
      return `${name}: this week isn’t open for rating yet.`;
    case 'no_lessons':
      return `${name}: the group had no lessons that week, so nothing is rated.`;
    case 'forbidden':
    case 'not_found':
      return `${name}: this group isn’t on your schedule now, so the rating wasn’t saved.`;
  }
  return `${name}: this rating wasn’t saved. Please give it again.`;
}
