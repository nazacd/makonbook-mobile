import { fetch as streamFetch } from 'expo/fetch';

import { API_URL, ApiError, authHeaders } from '@/lib/api/client';
import type { ErrorCode } from '@/lib/api/types';

// Reading a server-sent stream (the API's Arena stream and Mako's answers).
// React Native's own fetch gives the whole answer at once; Expo's
// (`expo/fetch`) gives it as it arrives, and can send the session's header,
// which the platform's EventSource can't. Not through lib/api/client: that
// one gives up after 15 seconds, and a stream is meant to stay open.

export type StreamEvent = { event: string; data: string };

/**
 * Opens a stream and hands over each event as it comes. Ends when the server
 * closes it, when `onEvent` answers 'stop', or when `signal` is aborted (then
 * it returns quietly). A refused request throws what the server said, as the
 * client does; a connection that can't be made or breaks throws 'network'.
 */
export async function readStream(path: string, init: { method?: 'GET' | 'POST'; body?: unknown; signal?: AbortSignal }, onEvent: (e: StreamEvent) => void | 'stop'): Promise<void> {
  let res: Awaited<ReturnType<typeof streamFetch>>;
  try {
    res = await streamFetch(API_URL + path, {
      method: init.method ?? 'GET',
      headers: { Accept: 'text/event-stream', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...authHeaders() },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
    });
  } catch {
    if (init.signal?.aborted) return;
    throw new ApiError(0, 'network', 'No connection to the server.');
  }
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
    const retry = Number(res.headers.get('Retry-After'));
    throw new ApiError(res.status, (body.error?.code ?? 'unknown') as ErrorCode, body.error?.message ?? `Request failed (${res.status}).`, res.headers.get('X-Request-ID') ?? undefined, Number.isFinite(retry) && retry > 0 ? retry : undefined);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      let cut: number;
      while ((cut = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        let event = 'message';
        let data = '';
        for (const line of block.split('\n')) {
          // A line that starts with a colon is a comment: the server's ping.
          if (line.startsWith('event:')) event = line.slice(6).trim();
          else if (line.startsWith('data:')) data += (data ? '\n' : '') + line.slice(5).replace(/^ /, '');
        }
        if (data && onEvent({ event, data }) === 'stop') return;
      }
    }
  } catch (e) {
    if (init.signal?.aborted) return;
    // What the reader of the events threw (the stream's own "error" event) is its to tell.
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'network', 'The connection to the server was lost.');
  } finally {
    reader.cancel().catch(() => {});
  }
}
