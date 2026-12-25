import { parseClassName, teacherTitle } from '@/lib/groups';
import { schoolClock } from '@/lib/schedule';

import type { BookingStudent, Busy, Slot } from './types';

// Which time suits whom. A slot names every student who is busy then, so
// ticking one more student asks the server nothing.

/** The ticked ones who can't come at this time. */
export const busyOf = (slot: { busy: number[] }, ids: number[]) => ids.filter((id) => slot.busy.includes(id));

/** The times that suit the ticked students first, then those with the fewest who can't, each by time. */
export function ranked(slots: Slot[], ids: number[]): Slot[] {
  return [...slots].sort((a, b) => busyOf(a, ids).length - busyOf(b, ids).length || a.starts_at.localeCompare(b.starts_at));
}

export const overlaps = (b: Busy, s: { starts_at: string; ends_at: string }) => Date.parse(b.starts_at) < Date.parse(s.ends_at) && Date.parse(b.ends_at) > Date.parse(s.starts_at);

/** "MS NODIRA PRE SAT ENGLISH 14:00 MWF" as a teacher says it; a name typed for people stays. */
export const lessonName = (name: string) => (/[a-z]/.test(name) ? name : teacherTitle(parseClassName(name)));

/** "Ali Valiyev has Pre-SAT English then, 14:00 to 15:30." */
export function clashWords(student: { name: string }, busy: Busy | undefined): string {
  if (!busy) return `${student.name} is busy then.`;
  const hours = `${schoolClock(Date.parse(busy.starts_at))} to ${schoolClock(Date.parse(busy.ends_at))}`;
  return `${student.name} has ${busy.kind === 'support' ? 'a support lesson' : lessonName(busy.name)} then, ${hours}.`;
}

/** Who of the ticked can't come at this time, each with what they have. */
export function clashes(slot: { starts_at: string; ends_at: string; busy: number[] }, ids: number[], students: BookingStudent[]): { student: BookingStudent; text: string }[] {
  return busyOf(slot, ids).flatMap((id) => {
    const student = students.find((s) => s.id === id);
    return student ? [{ student, text: clashWords(student, student.busy.find((b) => overlaps(b, slot))) }] : [];
  });
}

/** "Ali", "Ali and Madina", "Ali, Madina and Jasur". */
export function firstNames(people: { name: string }[]): string {
  const names = people.map((p) => p.name.split(' ')[0]!);
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
