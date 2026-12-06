import { hashKey, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { ApiError } from './client';
import { meQueryKey, useMe } from './queries';

const ME_HASH = hashKey(meQueryKey);
const lostConnection = (error: unknown) => error instanceof ApiError && (error.code === 'network' || error.code === 'timeout');

/** How long a refresh may take before "Updating…" shows: a quick one stays invisible. */
const SLOW_MS = 1500;

/**
 * Whether the server can be reached, judged by the profile refresh (it runs
 * at launch, on returning to the app, and every half minute while offline):
 * offline when it last failed for want of a connection, updating while a
 * refresh takes long, and when the data on screen was last fetched.
 */
export function useConnection() {
  const me = useMe();
  // The last refresh failed for want of a connection; it stays so while the
  // next one is tried, until one gets through.
  const offline = lostConnection(me.error);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!me.isFetching) return;
    const id = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(id);
      setSlow(false);
    };
  }, [me.isFetching]);
  return { offline, updating: !offline && me.isFetching && slow, updatedAt: me.dataUpdatedAt || null };
}

/**
 * When the connection comes back, whatever failed for want of it is fetched
 * again: a screen left on "didn't load" fills by itself, without waiting to be
 * pulled down or left and reopened. Mounted once, in the signed-in layout; it
 * listens to the profile's refreshes in the cache and holds no state, so the
 * layout isn't drawn again for it.
 */
export function useRetryOnReconnect() {
  const queryClient = useQueryClient();
  useEffect(() => {
    let offline = false;
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.query.queryHash !== ME_HASH) return;
      if (event.action.type === 'error') offline = lostConnection(event.action.error);
      else if (event.action.type === 'success' && !event.action.manual && offline) {
        offline = false;
        void queryClient.refetchQueries({ type: 'active', predicate: (query) => query.state.status === 'error' && query.state.error instanceof ApiError && query.state.error.transient });
      }
    });
  }, [queryClient]);
}
