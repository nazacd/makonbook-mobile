import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

import { api, ApiError, sameSession } from '@/lib/api/client';
import { CRITERIA, type Criterion } from '@/lib/api/rating';

import type { WeekRating, WeekSaved } from './types';

// The teacher's weekly ratings on their way to the server. Each is written on
// the phone the moment its card is passed, shown as given, and sent as soon
// as there is a connection; the server says for each student whether it was
// saved. Only the latest rating of a student in a week waits (sending twice
// is safe, and the server compares the times), so a change made offline
// replaces the one before it.
//
// A server that answers 500 again and again must not hold up the class: then
// the students go one by one, and the one it can't take is set aside, still
// kept, tried again later, and the teacher is told once.
//
// Kept under the person, like the homework marks (lib/homework/queue): ids,
// scores and comments, no names. Signing out stops the sending; what waits
// goes when the same person signs in again, and never under anybody else.
// (Their id doesn't change under a session: only support teachers' accounts
// are joined, and those have no groups to rate.)

export type WeekScores = Record<Criterion, number>;
/** `missing`: the student counted as missing until this one. `at`: when the card was passed, by this phone's clock. */
export type Waiting = { group: number; week: string; client: number; scores: WeekScores; comment: string | null; at: string; missing: boolean; /** Set aside: the server couldn't take this one. */ aside?: boolean; /** The teacher was told so. */ told?: boolean };
/** What didn't end as the teacher meant, to be said once. */
export type Note = { id: number; group: number; week: string; client: number; kind: 'older' | 'taken_back' | 'refused' | 'aside'; code: string | null };
export type RatingQueue = { waiting: Waiting[]; stuck: 'offline' | 'server' | null; notes: Note[] };

const EMPTY: RatingQueue = { waiting: [], stuck: null, notes: [] };
const storageKey = (person: string) => `@makonbook/rating/${person}/queue`;
const BACKOFF = [1, 2, 4, 8, 12];
/** How often one request may be answered 500 before its students go one by one, or its one student is set aside. */
const FAILS = 3;
/** What was set aside is tried again this much later, and whenever the app comes back to the front. */
const ASIDE_MS = 5 * 60_000;
/** The server takes 100 students at once. */
const MOST = 100;

type Entry = { person: string; state: RatingQueue; ready: Promise<void>; running: boolean; wake: (() => void) | null; /** Tries again what was set aside. */ later: ReturnType<typeof setTimeout> | null; saving: Promise<void> };
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
const answered = new Set<(person: string, group: number, answer: WeekSaved) => void>();
let era = 0;
let noteId = 0;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
/** Told each answer of the server, so the sheets on screen follow it. */
export function onAnswer(listener: (person: string, group: number, answer: WeekSaved) => void) {
  answered.add(listener);
  return () => void answered.delete(listener);
}
export const queueOf = (person: string): RatingQueue => entries.get(person)?.state ?? EMPTY;

const patch = (e: Entry, p: Partial<RatingQueue>) => {
  e.state = { ...e.state, ...p };
  listeners.forEach((l) => l());
};
const same = (a: Pick<Waiting, 'group' | 'week' | 'client'>, b: Pick<Waiting, 'group' | 'week' | 'client'>) => a.group === b.group && a.week === b.week && a.client === b.client;

function save(e: Entry) {
  const at = era;
  e.saving = e.saving
    .then(() => {
      if (at !== era) return;
      const { waiting } = e.state;
      return waiting.length > 0 ? AsyncStorage.setItem(storageKey(e.person), JSON.stringify(waiting)) : AsyncStorage.removeItem(storageKey(e.person));
    })
    .catch(() => {});
}

function entry(person: string): Entry {
  const old = entries.get(person);
  if (old) return old;
  const e: Entry = { person, state: EMPTY, ready: Promise.resolve(), running: false, wake: null, later: null, saving: Promise.resolve() };
  entries.set(person, e);
  e.ready = AsyncStorage.getItem(storageKey(person))
    .then((raw) => {
      const saved = raw ? (JSON.parse(raw) as Waiting[]) : [];
      // What was given since the app opened is newer than what was saved.
      patch(e, { waiting: [...saved.filter((w) => !e.state.waiting.some((x) => same(x, w))), ...e.state.waiting] });
    })
    .catch(() => {});
  return e;
}

/** What was set aside gets another chance. */
function again(e: Entry) {
  if (e.later) clearTimeout(e.later);
  e.later = null;
  if (e.state.waiting.some((w) => w.aside)) patch(e, { waiting: e.state.waiting.map((w) => (w.aside ? { ...w, aside: false } : w)) });
}

/** Text without what a keyboard never types and a server may choke on: control characters, half an emoji at the cut. */
const clean = (text: string) => [...text].filter((ch) => ch === '\n' || !(ch < ' ' || (ch >= '\u007f' && ch <= '\u009f') || (ch >= '\ud800' && ch <= '\udfff' && ch.length === 1))).join('').trim();

/** Reads what an earlier run left unsent, and sends it. */
export async function resume(person: string): Promise<void> {
  const e = entry(person);
  await e.ready;
  if (!e.running) again(e);
  void run(e);
}

let last = 0;
/** A card was passed: this student's rating of the week. It takes the place of one still waiting, which is never sent after it. */
export function give(person: string, rating: Omit<Waiting, 'at'>) {
  const e = entry(person);
  const before = e.state.waiting.find((w) => same(w, rating));
  // Its own moment, always after the one before: that is what makes each rating a request of its own.
  last = Math.max(Date.now(), last + 1);
  patch(e, { waiting: [...e.state.waiting.filter((w) => w !== before), { ...rating, comment: rating.comment == null ? null : clean(rating.comment), missing: rating.missing || !!before?.missing, at: new Date(last).toISOString() }] });
  void e.ready.then(() => {
    save(e);
    void run(e);
  });
}

export function dismissNotes(person: string) {
  const e = entries.get(person);
  if (e && e.state.notes.length > 0) patch(e, { notes: [] });
}

/** Tries again now what waits for a connection. */
export function kick() {
  for (const e of entries.values()) {
    if (e.wake) e.wake();
    else if (e.state.waiting.length > 0) {
      again(e);
      void run(e);
    }
  }
}

/** Signed out: nothing more is sent; what waits stays on the phone for the same person. */
export function stopRatings() {
  era++;
  const old = [...entries.values()];
  entries.clear();
  for (const e of old) {
    e.wake?.();
    if (e.later) clearTimeout(e.later);
  }
  listeners.forEach((l) => l());
}

/** One request at a time, a group's week in each, the oldest first. */
async function run(e: Entry) {
  if (e.running) return;
  e.running = true;
  const at = era;
  const mine = sameSession();
  let tries = 0;
  /** 500s in a row for the same request, and whether its students go one by one now. */
  let fails = 0;
  let single = false;
  const settle = (done: Waiting[], notes: Omit<Note, 'id'>[]) => {
    // One given again while it was being sent stays: it is newer.
    patch(e, { waiting: e.state.waiting.filter((w) => !done.includes(w)), stuck: null, notes: [...e.state.notes, ...notes.map((n) => ({ ...n, id: ++noteId }))] });
    save(e);
    tries = 0;
    fails = 0;
  };
  // One that was set aside before goes last, and by itself: it must not hold up the rest again.
  const ready = () => e.state.waiting.filter((w) => !w.aside).sort((a, b) => Number(!!a.told) - Number(!!b.told));
  try {
    while (at === era && mine() && ready().length > 0) {
      const first = ready()[0]!;
      const batch = single || first.told ? [first] : ready().filter((w) => !w.told && w.group === first.group && w.week === first.week).slice(0, MOST);
      const about = (w: Waiting) => ({ group: w.group, week: w.week, client: w.client });
      try {
        const answer = await api.PUT('/v1/teacher/groups/{id}/week-ratings/{week}', {
          params: { path: { id: first.group, week: first.week } },
          // Both times always: the same request again is known by them, and never goes over a newer rating.
          body: { sent_at: new Date().toISOString(), ratings: batch.map((w) => ({ client_id: w.client, ...w.scores, ...(w.comment == null ? {} : { comment: w.comment }), saved_at: w.at })) },
        });
        if (at !== era) return;
        const by = new Map(answer.results.map((r) => [r.client_id, r]));
        answered.forEach((l) => l(e.person, first.group, answer));
        // A student the answer leaves out would be asked about for ever: they are done with too.
        settle(
          batch,
          batch.flatMap((w): Omit<Note, 'id'>[] => {
            const r = by.get(w.client);
            return r?.status === 'older' || r?.status === 'refused' ? [{ ...about(w), kind: r.status === 'older' && !r.rating ? 'taken_back' : r.status, code: r.code }] : [];
          }),
        );
      } catch (err) {
        if (at !== era || !mine()) return;
        const waits = !(err instanceof ApiError) || err.transient || err.status === 429;
        if (!waits) {
          settle(batch, batch.map((w) => ({ ...about(w), kind: 'refused' as const, code: err.code })));
          continue;
        }
        // The server's own fault with what is in the request (not "busy" or "away", which pass): not for ever.
        if (err instanceof ApiError && err.status === 500 && ++fails >= FAILS) {
          fails = 0;
          tries = 0;
          if (batch.length > 1) {
            single = true;
            continue;
          }
          const tell = !first.told;
          patch(e, { waiting: e.state.waiting.map((w) => (w === first ? { ...w, aside: true, told: true } : w)), notes: tell ? [...e.state.notes, { ...about(first), id: ++noteId, kind: 'aside', code: null }] : e.state.notes });
          save(e);
          continue;
        }
        patch(e, { stuck: err instanceof ApiError && (err.code === 'network' || err.code === 'timeout') ? 'offline' : 'server' });
        const seconds = Math.min(30, Math.max(BACKOFF[Math.min(tries++, BACKOFF.length - 1)]!, err instanceof ApiError ? (err.retryAfter ?? 0) : 0));
        await new Promise<void>((done) => {
          const timer = setTimeout(done, seconds * 1000);
          e.wake = () => {
            clearTimeout(timer);
            done();
          };
        });
        e.wake = null;
      }
    }
  } finally {
    e.running = false;
    if (at === era && mine() && e.state.waiting.length > 0) {
      if (ready().length > 0) void run(e);
      else {
        patch(e, { stuck: 'server' });
        e.later ??= setTimeout(() => {
          e.later = null;
          if (at !== era) return;
          again(e);
          void run(e);
        }, ASIDE_MS);
      }
    }
  }
}

AppState.addEventListener('change', (s) => {
  if (s === 'active') kick();
});

/** The week's grade as the server works it out: the mean of the five. */
export const gradeOf = (s: WeekScores | WeekRating): number => Math.round((CRITERIA.reduce((n, c) => n + s[c], 0) / CRITERIA.length) * 10) / 10;
