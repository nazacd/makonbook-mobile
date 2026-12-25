import type { Booking, Canceller, Problem, WhyNot } from '@/lib/bookings/types';
import { clashWords } from '@/lib/bookings/slots';
import { ApiError } from '@/lib/api/client';
import { refusedWith } from '@/lib/api/bookings';
import { describeError } from '@/lib/api/errors';

/** Booking isn't possible: what is so, and who can help. */
export function whyNotWords(why: WhyNot, message: string | null, teacher: string | undefined): { title: string; message: string } {
  const first = teacher?.split(' ')[0] ?? 'Your support teacher';
  switch (why) {
    case 'no_support_teacher':
      return { title: 'No support teacher yet', message: 'You don’t have a support teacher yet. Please ask the office: they can give you one.' };
    case 'support_off':
      return { title: `${first} isn’t giving support lessons now`, message: 'Please ask the office who can help your students until then.' };
    case 'no_hours':
      return { title: `${first} has no hours yet`, message: `Ask ${first} to set their weekly hours in the app, under Support. Then you can book here.` };
    case 'no_free_time':
      return { title: `${first} has no free time`, message: `Everything in the next two weeks is taken. Ask ${first} if they can add hours, or look again in a day or two.` };
    default:
      return { title: 'You can’t book right now', message: message ?? 'Please ask the office.' };
  }
}

export const cancelledBy = (who: Canceller | null, b: Pick<Booking, 'support_teacher'>): string => (who === 'student' ? 'by the student' : who === 'support_teacher' ? `by ${b.support_teacher.name.split(' ')[0]}` : who === 'teacher' ? 'by you' : who === 'office' ? 'by the office' : '');

/** The server's sentence, or ours. */
export const problemWords = (p: Problem): string =>
  p.message || (p.code === 'homework_check' ? 'There is a homework check then now.' : p.code === 'hours' ? 'It is outside the support teacher’s hours now.' : p.code === 'support_off' ? 'Support lessons are switched off for this teacher now.' : 'Something changed since it was booked.');

/** Why a booking wasn't taken. */
export function refusalWords(e: unknown): string {
  if (!(e instanceof ApiError)) return describeError(e);
  const more = refusedWith(e);
  switch (e.code) {
    case 'support_slot_taken':
      return more.nearest?.length ? 'That time was taken a moment ago. The nearest free ones:' : 'That time was taken a moment ago. Please choose another.';
    case 'support_students_busy':
      return `${(more.clashes ?? []).map((c) => clashWords(c.student, c.busy)).join(' ')}${more.nearest?.length ? ' The nearest times that suit:' : ''}`.trim() || 'A student has a lesson then.';
    case 'support_full':
      return more.places ? `There ${more.places === 1 ? 'is only 1 place' : `are only ${more.places} places`} left in that lesson.` : 'That lesson has no places left.';
    default:
      return describeError(e);
  }
}
