import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

import { api, ApiError, sameSession } from '@/lib/api/client';
import { schoolDate } from '@/lib/schedule';

import { withResult, type HomeworkCheck, type HomeworkMarkResult, type Op } from './marks';

// The support teacher's marks on their way to the server (the API's spec
// 43.3). A classroom's connection comes and goes, and a check is fifteen
// swipes in a minute, so a mark never waits for an answer: it is written on
// the phone, shown at once, and sent after the ones before it, strictly in
// order (a take back only makes sense after its mark). What fails for want
// of a connection is tried again by itself; closing the app loses nothing:
// the marks are there, and go out, when it opens again.
//
// Two things are kept per check: the changes not sent yet (only ids: they
// outlive signing out, for the same person's next sign-in the same day), and
// the check as the server last answered it, so the cards are there without a
// connection (names and photos: deleted with the session).
//
// It lives outside React: sending goes on when the screen is left.

/** Something that didn't end as the teacher meant it, said once on the check's screen. */
export type Note = { id: number; kind: 'closed' | 'left' | 'not_taken_back' | 'refused'; clients: number[] };

export type CheckState = {
  /** The check as the server last answered it; null until it is first read. */
  check: HomeworkCheck | null;
  ops: Op[];
  /** Why the first change waits: no connection, or the server had a moment. null: nothing waits, or it is being sent. */
  waiting: 'offline' | 'server' | 'not_open' | null;
  /** 404: given to another support teacher, or no longer there. */
  gone: boolean;
  /** How many changes were still unsent when it went. */
  lost: number;
  notes: Note[];
};

type Entry = { person: string; id: string; state: CheckState; ready: Promise<void>; running: boolean; wake: (() => void) | null; /** Answers to changes so far: a check read before one of them is out of date. */ rev: number; saving: Promise<void> };

const EMPTY: CheckState = { check: null, ops: [], waiting: null, gone: false, lost: 0, notes: [] };
const root = (person: string) => `@makonbook/homework/${person}/`;
const opsKey = (person: string, id: string) => `${root(person)}ops/${id}`;
const checkKey = (person: string, id: string) => `${root(person)}check/${id}`;
/** Waits between tries, in seconds: short, a lesson's first minutes are few. */
const BACKOFF = [1, 2, 4, 8, 12];

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let noteId = 0;
/** Counts sign-outs: an entry made before one has nothing to say after it. */
let era = 0;

const tell = () => listeners.forEach((l) => l());

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const stateOf = (person: string, id: string): CheckState => entries.get(`${person}|${id}`)?.state ?? EMPTY;

const patch = (e: Entry, p: Partial<CheckState>) => {
  e.state = { ...e.state, ...p };
  tell();
};

type SavedOps = { day: string; ops: Op[] };

/** Writes one after another, so the last state is the one that stays. */
function save(e: Entry, what: 'ops' | 'check') {
  const at = era;
  e.saving = e.saving
    .then(async () => {
      if (at !== era) return;
      if (what === 'check') {
        if (e.state.check) await AsyncStorage.setItem(checkKey(e.person, e.id), JSON.stringify(e.state.check));
      } else if (e.state.ops.length > 0) await AsyncStorage.setItem(opsKey(e.person, e.id), JSON.stringify({ day: schoolDate(Date.now()), ops: e.state.ops } satisfies SavedOps));
      else await AsyncStorage.removeItem(opsKey(e.person, e.id));
    })
    .catch(() => {});
}

function entry(person: string, id: string): Entry {
  const k = `${person}|${id}`;
  const old = entries.get(k);
  if (old) return old;
  const e: Entry = { person, id, state: EMPTY, ready: Promise.resolve(), running: false, wake: null, rev: 0, saving: Promise.resolve() };
  entries.set(k, e);
  e.ready = AsyncStorage.multiGet([opsKey(person, id), checkKey(person, id)])
    .then(([ops, check]) => {
      const savedOps = ops?.[1] ? (JSON.parse(ops[1]) as SavedOps) : null;
      const savedCheck = check?.[1] ? (JSON.parse(check[1]) as HomeworkCheck) : null;
      // What was saved comes before anything done since the app opened.
      patch(e, { ops: [...(savedOps?.day === schoolDate(Date.now()) ? savedOps.ops : []), ...e.state.ops], check: e.state.check ?? savedCheck });
    })
    .catch(() => {});
  return e;
}

const note = (e: Entry, kind: Note['kind'], clients: number[]) => patch(e, { notes: [...e.state.notes, { id: ++noteId, kind, clients: [...new Set(clients)] }] });

export function dismissNotes(person: string, id: string) {
  const e = entries.get(`${person}|${id}`);
  if (e && e.state.notes.length > 0) patch(e, { notes: [] });
}

/** Opens a check from the phone's storage and sends what was left unsent. */
export async function openCheck(person: string, id: string): Promise<void> {
  const e = entry(person, id);
  await e.ready;
  void run(e);
}

/**
 * Reads a check from the server into its state. An answer that a mark
 * overtook (sent and confirmed while the check was being read) is out of date
 * and read again.
 */
export async function loadCheck(person: string, id: string): Promise<HomeworkCheck> {
  const e = entry(person, id);
  await e.ready;
  const at = era;
  for (let i = 0; ; i++) {
    const rev = e.rev;
    let check: HomeworkCheck;
    try {
      check = await api.GET('/v1/teacher/homework-checks/{checkId}', { params: { path: { checkId: id } } });
    } catch (err) {
      if (at === era && isGone(err)) leave(e);
      throw err;
    }
    if (at !== era) return check;
    if (rev !== e.rev && i < 3) continue;
    patch(e, { check, gone: false, lost: 0 });
    save(e, 'check');
    if (check.status !== 'open' && e.state.ops.length > 0) over(e);
    else void run(e);
    return check;
  }
}

/** The check's new state after Finish, which answers the whole of it. */
export function putCheck(person: string, check: HomeworkCheck) {
  const e = entry(person, check.id);
  e.rev++;
  patch(e, { check });
  save(e, 'check');
}

const isGone = (err: unknown) => err instanceof ApiError && (err.status === 404 || err.code === 'not_support_teacher');

/** The check isn't this teacher's any more: nothing more can be sent for it, and its names don't stay here. */
function leave(e: Entry) {
  patch(e, { gone: true, lost: e.state.lost + e.state.ops.length, ops: [], waiting: null });
  save(e, 'ops');
  void AsyncStorage.removeItem(checkKey(e.person, e.id)).catch(() => {});
}

/** The check ended before these reached it. */
function over(e: Entry) {
  const lost = e.state.ops.filter((op) => {
    const now = e.state.check?.cards.find((c) => c.client_id === op.client)?.mark;
    return op.kind === 'mark' ? now?.done !== op.done : !!now;
  });
  patch(e, { ops: [], waiting: null });
  save(e, 'ops');
  if (lost.length > 0) note(e, 'closed', lost.map((o) => o.client));
}

/** Adds a change: shown at once, written down, sent in its turn. */
function add(person: string, id: string, op: Op) {
  const e = entry(person, id);
  patch(e, { ops: [...e.state.ops, op] });
  void e.ready.then(() => {
    save(e, 'ops');
    void run(e);
  });
}

export const mark = (person: string, id: string, client: number, done: boolean) => add(person, id, { kind: 'mark', client, done });
export const takeBack = (person: string, id: string, client: number) => add(person, id, { kind: 'take_back', client });

/** Tries again now what waits for a connection. */
export function kick() {
  for (const e of entries.values()) {
    if (e.wake) e.wake();
    else if (e.state.ops.length > 0) void run(e);
  }
}

/** At the start: every check with marks left unsent (the app was closed before they went), today's sent and older days' dropped. */
export async function resume(person: string): Promise<void> {
  const prefix = `${root(person)}ops/`;
  const keys = await AsyncStorage.getAllKeys().catch(() => [] as readonly string[]);
  const today = schoolDate(Date.now());
  // A check is one day's: yesterday's names have no business here.
  for (const k of keys.filter((x) => x.startsWith(`${root(person)}check/`))) {
    const day = await AsyncStorage.getItem(k)
      .then((raw) => (raw ? (JSON.parse(raw) as HomeworkCheck).day : null))
      .catch(() => null);
    if (day !== today) await AsyncStorage.removeItem(k).catch(() => {});
  }
  for (const k of keys.filter((x) => x.startsWith(prefix))) await openCheck(person, k.slice(prefix.length));
}

/** Signed out: the names go from the phone, and nothing more is sent; marks not sent yet wait for the same person. */
export async function forgetChecks(): Promise<void> {
  era++;
  const waiting = [...entries.values()];
  entries.clear();
  for (const e of waiting) e.wake?.();
  tell();
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('@makonbook/homework/') && k.includes('/check/'));
    if (keys.length > 0) await AsyncStorage.multiRemove(keys);
  } catch {
    // The next sign-out tries again.
  }
}

const send = (id: string, op: Op): Promise<HomeworkMarkResult> =>
  op.kind === 'mark'
    ? api.PUT('/v1/teacher/homework-checks/{checkId}/marks/{clientId}', { params: { path: { checkId: id, clientId: op.client } }, body: { done: op.done } })
    : api.POST('/v1/teacher/homework-checks/{checkId}/take-back', { params: { path: { checkId: id } }, body: { client_id: op.client } });

/** Sends a check's changes one at a time until none is left (one runner per check). */
async function run(e: Entry) {
  if (e.running) return;
  e.running = true;
  const at = era;
  const same = sameSession();
  let tries = 0;
  /** The first change is done with: confirmed, or it can't be. */
  const next = () => {
    tries = 0;
    patch(e, { ops: e.state.ops.slice(1), waiting: null });
    save(e, 'ops');
  };
  /** What the check says now; null when it can't be read (then `e` says why, or it is tried again). */
  const reread = async () => {
    const check = await api.GET('/v1/teacher/homework-checks/{checkId}', { params: { path: { checkId: e.id } } });
    if (at === era) {
      patch(e, { check });
      save(e, 'check');
    }
    return check;
  };
  try {
    while (at === era && same() && e.state.ops.length > 0) {
      const op = e.state.ops[0]!;
      try {
        const r = await send(e.id, op);
        if (at !== era) return;
        e.rev++;
        if (e.state.check) patch(e, { check: withResult(e.state.check, r) });
        next();
        save(e, 'check');
        continue;
      } catch (err) {
        if (at !== era || !same()) return;
        const code = err instanceof ApiError ? err.code : 'unknown';
        try {
          if (isGone(err)) {
            // The check is another's now, or this student left the group: reading the check tells.
            await reread();
            next();
            note(e, 'left', [op.client]);
            continue;
          }
          if (code === 'check_closed') {
            await reread();
            over(e);
            return;
          }
          if (code === 'mark_changed' || code === 'nothing_to_take_back') {
            // Taken back already (the answer to the first try was lost), or marked from another phone since.
            const check = await reread();
            const still = check.cards.find((c) => c.client_id === op.client)?.mark;
            next();
            if (still) note(e, 'not_taken_back', [op.client]);
            continue;
          }
        } catch (again) {
          if (at !== era || !same()) return;
          if (isGone(again)) return leave(e);
          // Couldn't read it now: the change stays first, and is tried again below.
        }
        const waits = err instanceof ApiError && (err.transient || err.status === 429 || code === 'check_not_open' || code === 'check_closed' || isGone(err) || code === 'mark_changed' || code === 'nothing_to_take_back');
        if (!waits) {
          next();
          note(e, 'refused', [op.client]);
          void reread().catch(() => {});
          continue;
        }
        patch(e, { waiting: code === 'check_not_open' ? 'not_open' : code === 'network' || code === 'timeout' ? 'offline' : 'server' });
        const seconds = Math.min(30, Math.max(BACKOFF[Math.min(tries++, BACKOFF.length - 1)]!, (err as ApiError).retryAfter ?? 0));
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
    // A change added in the very moment this ended.
    if (at === era && same() && e.state.ops.length > 0 && !e.state.gone) void run(e);
  }
}

// Back in front: what waited goes at once.
AppState.addEventListener('change', (s) => {
  if (s === 'active') kick();
});
