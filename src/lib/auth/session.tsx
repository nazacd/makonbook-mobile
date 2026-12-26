import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { deleteMyAccount } from '@/lib/api/accounts';
import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api/client';
import type { LoginResponse, Profile } from '@/lib/api/types';
import { meQueryKey } from '@/lib/api/queries';
import { deleteSaved, keepSaved, restoreSaved } from '@/lib/api/saved';
import { forgetChecks, setPerson, setSession } from '@/lib/homework/queue';
import { stopRatings } from '@/lib/rating/queue';
import { dropDrafts } from '@/lib/rating/week';
import { forgetWeeks } from '@/lib/api/week';
import { forgetUploads } from '@/lib/sets/upload';
import { getDeviceId, newMark } from './device';
import { erasePerson } from './erase';
import { endSession, flushLogouts } from './logouts';
import { deleteItem, getItem, setItem } from './secure-storage';

const TOKEN_KEY = 'makonbook.session_token';
/** A random mark of this sign-in (never sent): what the phone wrote in it can be told from another sign-in's. */
const MARK_KEY = 'makonbook.session_mark';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: AuthStatus;
  signIn: (login: string, password: string) => Promise<void>;
  /**
   * Signs in with an answer the server already gave: an email code, a Google
   * or Telegram ticket, a new account, a reset password, or a proven phone
   * number that belonged to another account (the session moves to it).
   */
  adopt: (login: LoginResponse) => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * Deletes the signed-in person's own account for good (an account made
   * here, never the school's), then what this phone kept of it. Throws what
   * the server answered when it refuses.
   */
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Who is signed in, as far as this device knows. The token is read from secure
// storage once at launch; everything about the person comes from /v1/me
// (useMe). The last profile is kept on the phone (lib/api/saved), so the app
// opens at once, also offline, and refreshes it in the background.
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let cancelled = false;
    getItem(TOKEN_KEY)
      .catch(() => null)
      .then(async (token) => {
        if (token) {
          let mark = await getItem(MARK_KEY).catch(() => null);
          if (!mark) {
            mark = newMark();
            await setItem(MARK_KEY, mark).catch(() => {});
          }
          setSession(mark);
          await restoreSaved(queryClient);
        }
        if (cancelled) return;
        setAuthToken(token);
        setStatus(token ? 'signedIn' : 'signedOut');
      });
    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  useEffect(() => keepSaved(queryClient), [queryClient]);

  // Who is signed in can get another id under the same session: a support
  // teacher's account joined with their HolliHop card. Nobody signs out; the
  // homework marks waiting here go along, and what depends on the groups is
  // read again.
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'success' || event.query.queryKey.length !== 1 || event.query.queryKey[0] !== meQueryKey[0]) return;
        const me = event.query.state.data as Profile | undefined;
        if (!me || !setPerson(`${me.kind}-${me.id}`)) return;
        for (const queryKey of [['teacher-lessons'], ['homework-checks']]) void queryClient.invalidateQueries({ queryKey });
      }),
    [queryClient],
  );

  // Logouts the server hasn't heard of yet (the phone was offline then).
  useEffect(() => void flushLogouts(), []);

  // Forget the session on this device. Never fails: a broken keychain must not
  // leave someone stuck signed in.
  async function forget() {
    setAuthToken(null);
    await deleteItem(TOKEN_KEY).catch(() => {});
    await deleteItem(MARK_KEY).catch(() => {});
    queryClient.clear();
    stopRatings();
    dropDrafts();
    await Promise.all([deleteSaved(), forgetChecks(), forgetWeeks(), forgetUploads()]);
    setStatus('signedOut');
  }

  useEffect(() => {
    setUnauthorizedHandler(() => void forget());
    return () => setUnauthorizedHandler(null);
  });

  async function signIn(login: string, password: string) {
    await adopt(
      await api.post<LoginResponse>('/v1/auth/login', {
        login: login.trim(),
        password,
        device_id: await getDeviceId(),
      }),
    );
  }

  async function adopt(response: LoginResponse) {
    const mark = newMark();
    // The mark first: closed in between, the old session only has a mark that fits nothing.
    await setItem(MARK_KEY, mark);
    await setItem(TOKEN_KEY, response.token);
    // An answer about whoever was here before must not arrive under the new session.
    void queryClient.cancelQueries({ queryKey: meQueryKey });
    setSession(mark);
    setAuthToken(response.token);
    // Someone else's cached answers must not show under the new session.
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== meQueryKey[0] && query.queryKey[0] !== 'app-config' });
    queryClient.setQueryData(meQueryKey, response.user);
    setStatus('signedIn');
  }

  async function signOut() {
    // The token is deleted here whatever the server says, and the person
    // doesn't wait on it. The server is told for certain, though: a logout it
    // never heard of would leave this phone notified for the account
    // (lib/auth/logouts).
    const token = await getItem(TOKEN_KEY).catch(() => null);
    await forget();
    if (token) await endSession(token, '/v1/auth/logout');
  }

  async function deleteAccount() {
    const me = queryClient.getQueryData<Profile>(meQueryKey);
    await deleteMyAccount();
    // The account is gone: nothing of it stays on the phone either. No
    // sign-out call, the server ended every session with it.
    if (me) await erasePerson(`${me.kind}-${me.id}`).catch(() => {});
    await forget();
  }

  return <AuthContext value={{ status, signIn, adopt, signOut, deleteAccount }}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
