import type { Schemas } from '@/lib/api/types';
import { schoolDate } from '@/lib/schedule';

// A homework check as this phone shows it: what the server last answered,
// with the marks made here since laid over it in order. Pure: no storage, no
// requests (those are ./queue).

export type HomeworkCheckSummary = Schemas['HomeworkCheckSummary'];
export type HomeworkCheck = Schemas['HomeworkCheck'];
export type HomeworkCard = Schemas['HomeworkCard'];
export type HomeworkMarkResult = Schemas['HomeworkMarkResult'];

/** A change made on this phone that the server hasn't confirmed yet. */
export type Op = { kind: 'mark'; client: number; done: boolean } | { kind: 'take_back'; client: number };

export type Marks = {
  /** Each marked student's mark: true, done; false, not done. */
  of: Map<number, boolean>;
  marked: number;
  notDone: number;
  /** The student marked last: whose mark Return takes back. */
  last: number | null;
};

/** The check's marks with the changes not sent yet. */
export function marksOf(check: HomeworkCheck, ops: Op[]): Marks {
  const of = new Map<number, boolean>();
  // The order the marks were made in, by their times; the server's own word for the last one wins.
  const order = check.cards
    .filter((c) => c.mark)
    .sort((a, b) => Date.parse(a.mark!.marked_at) - Date.parse(b.mark!.marked_at))
    .map((c) => c.client_id);
  for (const c of check.cards) if (c.mark) of.set(c.client_id, c.mark.done);
  const drop = (id: number) => {
    const i = order.indexOf(id);
    if (i >= 0) order.splice(i, 1);
  };
  if (check.last != null && of.has(check.last)) {
    drop(check.last);
    order.push(check.last);
  }
  const here = new Set(check.cards.map((c) => c.client_id));
  for (const op of ops) {
    if (!here.has(op.client)) continue;
    drop(op.client);
    if (op.kind === 'mark') {
      of.set(op.client, op.done);
      order.push(op.client);
    } else {
      of.delete(op.client);
    }
  }
  return { of, marked: of.size, notDone: [...of.values()].filter((done) => !done).length, last: order[order.length - 1] ?? null };
}

/** The lesson's attendance has the student absent: no mark is needed, and no homework message goes to the parents (one about the absence does). */
export const isAbsent = (c: HomeworkCard): boolean => c.attendance === 'absent';

/** Half an hour after a lesson the homework messages go out whether attendance has said anything or not (the API's spec 43.4). */
const ATTENDANCE_WAIT_MS = 30 * 60_000;

/** Whom the check asks about, and whose parents hear of it: at once (`now`), or once attendance says the student was there (`later`). */
export function tellOf(check: HomeworkCheck, marks: Marks, now: number) {
  const absent = check.cards.filter((c) => isAbsent(c) && !marks.of.has(c.client_id));
  const told = check.cards.filter((c) => marks.of.get(c.client_id) === false && !isAbsent(c));
  const waits = now < Date.parse(check.ends_at) + ATTENDANCE_WAIT_MS;
  // `attendance` is missing from an API that doesn't wait for it: all are told at once there.
  const later = waits ? told.filter((c) => c.attendance === null) : [];
  return { absent, asked: check.cards.length - absent.length, told, later: later.length, now: told.length - later.length };
}

/** The check with what the server answered to one mark (or a mark taken back). */
export function withResult(check: HomeworkCheck, r: HomeworkMarkResult): HomeworkCheck {
  return { ...check, students: r.students, marked: r.marked, not_done: r.not_done, last: r.last, cards: check.cards.map((c) => (c.client_id === r.client_id ? { ...c, mark: r.mark } : c)) };
}

/** Whether marks can be made now: the server's word, or its opening time once that has passed; until the school's day ends. */
export const canMark = (c: HomeworkCheckSummary, now: number): boolean => c.status === 'open' && (c.can_mark_now || (now >= Date.parse(c.opens_at) && schoolDate(now) === c.day));
