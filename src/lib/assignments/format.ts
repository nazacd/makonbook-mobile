// How a deadline is written, in school time (UTC+5): the web app's
// components/assignments/format.ts.

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');
const school = (iso: string) => new Date(Date.parse(iso) + 5 * 3_600_000);

/** "Thu 18:00" within a week either way, else "12 Nov". */
export function dueShort(iso: string, now: number): string {
  const d = school(iso);
  const days = (Date.parse(iso) - now) / 86_400_000;
  if (days > -6 && days < 6) return `${WEEKDAYS[d.getUTCDay()]} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "in 3 days", "in 5 hours", "2 days ago". */
export function dueRelative(iso: string, now: number): string {
  const ms = Date.parse(iso) - now;
  const abs = Math.abs(ms);
  const h = Math.round(abs / 3_600_000);
  const d = Math.round(abs / 86_400_000);
  const amount = abs < 3_600_000 ? 'less than an hour' : h < 36 ? `${h} ${h === 1 ? 'hour' : 'hours'}` : `${d} ${d === 1 ? 'day' : 'days'}`;
  return ms >= 0 ? `in ${amount}` : `${amount} ago`;
}

/**
 * The same for something that has happened ("2 hours ago"). The moment may be a
 * little ahead of `now`, which ticks every half minute and follows the phone's
 * clock, not the server's: it is still "less than an hour ago", never "in less
 * than an hour".
 */
export function agoRelative(iso: string, now: number): string {
  return dueRelative(iso, Math.max(now, Date.parse(iso) + 1));
}

/** "12 Nov, 18:00": short enough for half a card. */
export function dueLong(iso: string): string {
  const d = school(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}

export type Tab = 'new' | 'run' | 'passed';

/** Which tab a student's assignment sits on. */
export const tabOf = (a: { mine: { finished_at: string | null; status: string } }): Tab => (a.mine.finished_at ? 'passed' : a.mine.status === 'in_progress' ? 'run' : 'new');
