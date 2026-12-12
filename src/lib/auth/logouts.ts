import { ApiError, requestAs } from '@/lib/api/client';

import { deleteItem, getItem, setItem } from './secure-storage';

// Ending a session on the server, for certain.
//
// Signing out deletes the token here at once, whatever the server says. But a
// logout the server never hears of (no connection at that moment) leaves the
// session alive there, and the server keeps sending that account's push
// notifications to this phone (the API's spec 39.2: a phone belongs to a
// session). So a logout that didn't get through is kept and sent again: at
// the next launch and whenever the app comes back to the front.

type Path = '/v1/auth/logout' | '/v1/parent/logout';
type Pending = { token: string; path: Path };

const KEY = 'makonbook.pending_logouts';
/** More than this many unsent logouts is not a real phone's life: the oldest go. */
const MAX = 12;

let queue: Pending[] | null = null;
let flushing: Promise<void> | null = null;

async function load(): Promise<Pending[]> {
  if (queue) return queue;
  let parsed: Pending[] = [];
  try {
    const raw = await getItem(KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(v)) parsed = v.filter((p): p is Pending => typeof p?.token === 'string' && (p?.path === '/v1/auth/logout' || p?.path === '/v1/parent/logout'));
  } catch {
    // A broken entry: nothing to send.
  }
  // Something may have been added while this read was under way.
  queue = queue ?? parsed;
  return queue;
}

async function save(next: Pending[]) {
  queue = next;
  if (next.length === 0) await deleteItem(KEY).catch(() => {});
  else await setItem(KEY, JSON.stringify(next)).catch(() => {});
}

/** Ends a session on the server: now if it can be reached, else as soon as it can. Never throws, never waits for the network. */
export async function endSession(token: string, path: Path): Promise<void> {
  const q = await load();
  await save([...q.filter((p) => p.token !== token), { token, path }].slice(-MAX));
  void flushLogouts();
}

/** Sends the logouts that are still owed. */
export function flushLogouts(): Promise<void> {
  flushing ??= (async () => {
    try {
      for (const p of [...(await load())]) {
        try {
          await requestAs(p.token, 'POST', p.path);
        } catch (e) {
          // No answer, or the server is down: it is still owed. Any answer of
          // the server's (the session is already gone, say) settles it.
          if (!(e instanceof ApiError) || e.transient) continue;
        }
        await save((queue ?? []).filter((x) => x.token !== p.token));
      }
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}
