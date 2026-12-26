import { parseClassName, teacherTitle } from '@/lib/groups';
import { schoolClock } from '@/lib/schedule';

import type { BookingStudent, Busy, Slot } from './types';

// Which time suits whom. A slot names every student who is busy then, so
// ticking one more student asks the server nothing.

/** The ticked ones who can't come at this time. */
export const busyOf = (slot: { busy: number[] }, ids: number[]) => ids.filter((id) => slot.busy.includes(id));
/** Those who may have a lesson then: said, and up to the teacher. */
export const maybeOf = (slot: { maybe: number[] }, ids: number[]) => ids.filter((id) => slot.maybe.includes(id));

/** The times that suit the ticked students first, then those with the fewest who can't or may not, each by time. */
export function ranked(slots: Slot[], ids: number[]): Slot[] {
  return [...slots].sort((a, b) => busyOf(a, ids).length - busyOf(b, ids).length || maybeOf(a, ids).length - maybeOf(b, ids).length || a.starts_at.localeCompare(b.starts_at));
}

export const overlaps = (b: { starts_at: string; ends_at: string }, s: { starts_at: string; ends_at: string }) => Date.parse(b.starts_at) < Date.parse(s.ends_at) && Date.parse(b.ends_at) > Date.parse(s.starts_at);

/** "MS NODIRA PRE SAT ENGLISH 14:00 MWF" as a teacher says it; a name typed for people stays. */
export const lessonName = (name: string) => (/[a-z]/.test(name) ? name : teacherTitle(parseClassName(name)));

/** "Ali Valiyev has Pre-SAT English then, 14:00 to 15:30.", or "may have". */
export function clashWords(student: { name: string }, busy: Busy | undefined): string {
  if (!busy) return `${student.name} is busy then.`;
  const hours = `${schoolClock(Date.parse(busy.starts_at))} to ${schoolClock(Date.parse(busy.ends_at))}`;
  return `${student.name} ${busy.sure ? 'has' : 'may have'} ${busy.kind === 'support' ? 'a support lesson' : lessonName(busy.name)} then, ${hours}.`;
}

type Time = { starts_at: string; ends_at: string; busy: number[]; maybe: number[] };
type Clash = { student: BookingStudent; text: string };
const said = (slot: Time, ids: number[], students: BookingStudent[], sure: boolean): Clash[] =>
  ids.flatMap((id) => {
    const student = students.find((s) => s.id === id);
    if (!student) return [];
    const has = student.busy.find((b) => b.sure === sure && overlaps(b, slot));
    return [{ student, text: has || sure ? clashWords(student, has) : `${student.name} may have a lesson then.` }];
  });

/** Who of the ticked can't come at this time, each with what they have. */
export const clashes = (slot: Time, ids: number[], students: BookingStudent[]) => said(slot, busyOf(slot, ids), students, true);
/** Who may have a lesson then. It doesn't stop the booking. */
export const doubts = (slot: Time, ids: number[], students: BookingStudent[]) => said(slot, maybeOf(slot, ids), students, false);

/** "Ali", "Ali and Madina", "Ali, Madina and Jasur". */
export function firstNames(people: { name: string }[]): string {
  const names = people.map((p) => p.name.split(' ')[0]!);
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
