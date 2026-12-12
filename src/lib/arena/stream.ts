import { readStream } from '@/lib/sse';

// The Arena's live stream (GET /v1/arena/stream, server-sent events; the
// web's lib/arena/stream). A dropped stream comes back by itself, sooner
// first, then every 10 s at most; each reconnect starts with `hello` and the
// state as it is, so nothing has to be replayed.

export type StreamState = 'connecting' | 'open' | 'down';

export type ArenaStreamEvent = { kind: string; data: unknown };

/**
 * Opens the stream (with `watch`, also that match as a spectator sees it) and
 * calls onEvent for each event until the returned function is called.
 */
export function openArenaStream(watch: string | null, onEvent: (e: ArenaStreamEvent) => void, onState: (s: StreamState) => void): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retry = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const connect = async () => {
    if (stopped) return;
    controller = new AbortController();
    onState(retry === 0 ? 'connecting' : 'down');
    try {
      await readStream(`/v1/arena/stream${watch ? `?watch=${encodeURIComponent(watch)}` : ''}`, { signal: controller.signal }, ({ event, data }) => {
        if (event === 'hello') {
          retry = 0;
          onState('open');
        }
        try {
          onEvent({ kind: event, data: JSON.parse(data) as unknown });
        } catch {
          // A malformed event: skipped.
        }
      });
    } catch (e) {
      if (stopped) return;
      // Signed out, or no access: the screens' own requests say why. No use asking again.
      const status = (e as { status?: number }).status;
      if (status === 401 || status === 403) {
        onState('down');
        return;
      }
    }
    if (stopped) return;
    onState('down');
    retry++;
    timer = setTimeout(() => void connect(), Math.min(10_000, 500 * 2 ** Math.min(retry, 5)));
  };
  void connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    controller?.abort();
  };
}

// How far this phone's clock is from the server's (ms to add to Date.now()),
// from the last event that carried the server's time.
let skew = 0;
export function noteServerTime(iso: string | null | undefined): void {
  if (!iso) return;
  const t = Date.parse(iso);
  if (Number.isFinite(t)) skew = t - Date.now();
}
export function serverNow(): number {
  return Date.now() + skew;
}

// Which cup a match belongs to (the `cup` event says), so its result can lead
// back to the cup. Kept while the app runs.
const cupMatches = new Map<string, string>();
export function noteCupMatch(match: string, cup: string): void {
  cupMatches.set(match, cup);
}
export function cupOfMatch(match: string): string | null {
  return cupMatches.get(match) ?? null;
}
