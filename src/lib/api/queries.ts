import { focusManager, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { ApiError, api } from './client';
import type { AppConfig, Profile } from './types';

export const meQueryKey = ['me'] as const;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Retry only what a retry can fix; a 4xx will answer the same again.
        retry: (count, error) => count < 2 && error instanceof ApiError && error.transient,
        staleTime: 60_000,
      },
      mutations: { retry: false },
    },
  });
}

// React Query's "refetch on focus" means "app came back to the foreground" on
// a phone.
export function connectFocusManager() {
  if (Platform.OS === 'web') return () => {};
  const sub = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
  return () => sub.remove();
}

/**
 * Brings every screen up to date whenever the person moves to another one.
 * The navigator puts the screens under the one in front to sleep, and a
 * sleeping screen misses what happens to its data meanwhile: finishing
 * homework left its list showing "New" until it was pulled down; a book read
 * left the shelf under the reader without its page. Two things, a moment
 * after each move:
 * - every query in use says its state again, so a screen that slept through
 *   a fetch or a write draws what the cache holds now (nothing is fetched);
 * - whatever is out of date is fetched: invalidated, or older than its own
 *   staleTime. Work in progress (staleTime Infinity) is never touched.
 */
export function useRefreshOnNavigation() {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  useEffect(() => {
    // A moment later: the screen being returned to has to wake up first.
    const timer = setTimeout(() => {
      // What was fetched or written while this screen slept is in the cache, fresh, and the screen still shows
      // what it had: every query in use says its state again, and the screens that missed it draw it now.
      // (Nothing is fetched by this; a screen already up to date sees no change.)
      for (const query of queryClient.getQueryCache().findAll({ type: 'active' })) query.setState(query.state);
      void queryClient.refetchQueries({ type: 'active', stale: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [pathname, queryClient]);
}

export function useMe(enabled = true) {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: () => api.get<Profile>('/v1/me'),
    enabled,
    // Offline, try again every half minute, so the app notices the connection
    // coming back while it's open.
    refetchInterval: (query) => (query.state.error instanceof ApiError && query.state.error.transient ? 30_000 : false),
  });
}

/** The Arena is open to them: not to a support teacher whose account the office made (the API's spec 36.6). An older API doesn't say: it is. */
export const hasArena = (me: Pick<Profile, 'arena'> | undefined): boolean => (me?.arena as boolean | undefined) !== false;

/**
 * A support teacher whose account the office made: no Arena and no groups, so
 * the pages about groups (Assign, Groups, Rating) aren't theirs. A HolliHop
 * teacher whose groups have ended keeps those: there may be fines and old
 * assignments on them.
 */
export const supportOnly = (me: Profile | undefined): boolean => me?.kind === 'teacher' && !hasArena(me) && me.groups?.length === 0;

/** A student's parent code, for their parents (GET /v1/me/parent-code). */
export function useParentCode(enabled: boolean) {
  return useQuery({
    queryKey: ['me', 'parent-code'],
    queryFn: () => api.get<{ code: string }>('/v1/me/parent-code'),
    enabled,
    staleTime: Infinity, // it never changes
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      api.post<void>('/v1/auth/password', body),
    onSuccess: () => {
      queryClient.setQueryData<Profile>(meQueryKey, (me) => me && { ...me, must_change_password: false });
      queryClient.invalidateQueries({ queryKey: meQueryKey });
    },
  });
}

export function useSetUsername() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => api.put<{ username: string; /** A person looks at it first (no AI may): the old one stays until then. */ waiting?: boolean }>('/v1/auth/username', { username }),
    onSuccess: ({ username, waiting }) => {
      if (waiting) void queryClient.invalidateQueries({ queryKey: meQueryKey, exact: true });
      else queryClient.setQueryData<Profile>(meQueryKey, (me) => me && { ...me, username });
    },
  });
}

/** This build's version, e.g. "1.0.0". */
export const appVersion = Constants.expoConfig?.version ?? '0.0.0';

// Compares dotted versions numerically: 1.10.0 is newer than 1.9.2.
export function isOlder(version: string, than: string): boolean {
  const a = version.split('.').map(Number);
  const b = than.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x !== y) return x < y;
  }
  return false;
}

// Asked once per launch. Offline, or with the API down, the app carries on:
// the Level Check works without a network, and a forced update can wait for
// the next launch with a connection.
export function useUpdateRequired(): boolean {
  const { data } = useQuery({
    queryKey: ['app-config'],
    queryFn: () => api.get<AppConfig>('/v1/app/config'),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  if (!data || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return false;
  return isOlder(appVersion, data.min_app_version[Platform.OS]);
}
