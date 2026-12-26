import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useAppConfig } from '@/lib/api/accounts';
import { useNotifications } from '@/lib/api/assignments';
import { api } from '@/lib/api/client';
import { hasArena, useMe } from '@/lib/api/queries';
import { flushLogouts } from '@/lib/auth/logouts';
import { useAuth } from '@/lib/auth/session';
import { useParentUnread } from '@/lib/parent/hooks';
import { openForParent } from '@/lib/parent/open';
import { isParentPage } from '@/lib/parent/pages';
import { useParent } from '@/lib/parent/session';
import { canPush, notifications } from '@/lib/push/native';
import { ensureChannels, usePushPermission } from '@/lib/push/permission';
import { expoPushToken, registerChild, registerPerson } from '@/lib/push/register';
import { hrefForLink } from '@/lib/push/route';

// Push notifications' one place in the app (the API's spec 39). It draws
// nothing. It sits beside the navigator, not above it: what it holds must
// never re-render the screens (AGENTS gotcha 18).
//
//   - registers this phone for whoever it shows (the signed-in person, or a
//     parent's children), once they have allowed notifications;
//   - decides what a notification does while the app is open;
//   - opens the right screen when a notification is tapped, also when that
//     tap is what started the app;
//   - keeps the app icon's number at the unread count.

/** Where a banner over the screen would cost someone: a timed test, a duel. There it goes to the shade quietly. */
const BUSY = ['/practice/run', '/assessment', '/placement', '/training/drill', '/vocab/study', '/vocab/play', '/arena/duel', '/start/level', '/homework-checks/', '/rate-week/', '/homework/check/'];

/** Read by the foreground handler, which the package calls outside React. */
let path = '/';

type Data = { nid?: number; kind?: string; cat?: string; link?: string; for?: string };

const dataOf = (content: { data?: Record<string, unknown> | null } | undefined): Data => (content?.data ?? {}) as Data;

/** Once a day is enough to tell the server a phone it already knows. */
const AGAIN_AFTER = 86_400_000;

export function PushGate({ ready }: { /** The navigator is drawing routes (the session, parent state and fonts are known). */ ready: boolean }) {
  const queryClient = useQueryClient();
  const { status } = useAuth();
  const parent = useParent();
  const signedIn = status === 'signedIn';
  const me = useMe(signedIn).data;
  const parentMode = status === 'signedOut' && parent.kids.length > 0;
  const config = useAppConfig().data;
  const { permission } = usePushPermission();
  const pathname = usePathname();

  // Whose phone this is now: what a notification's `for` must say.
  const person = signedIn && me ? `${me.kind}:${me.id}` : null;
  const kids = parentMode ? parent.kids.map((k) => `${k.client_id}:${k.token}`).join(',') : '';

  useEffect(() => {
    path = pathname;
  }, [pathname]);

  // --- While the app is open ---
  useEffect(() => {
    const N = notifications();
    if (!N) return;
    void ensureChannels();
    N.setNotificationHandler({
      handleNotification: async () => {
        const busy = BUSY.some((p) => path.startsWith(p));
        return { shouldShowBanner: !busy, shouldShowList: true, shouldPlaySound: !busy, shouldSetBadge: true };
      },
    });
    // What arrived is in the list now: the bell shows it without waiting for the next poll.
    const received = N.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ predicate: (q) => isParentPage(q.queryKey) });
    });
    return () => received.remove();
  }, [queryClient]);

  // --- Registering the phone ---
  // Again when the token changes, the person or the children change, a parent
  // changes language, and once a day while the app is used.
  const [turn, setTurn] = useState(0);
  const sentAt = useRef(0);
  useEffect(() => {
    const N = notifications();
    if (!N) return;
    const token = N.addPushTokenListener(() => setTurn((t) => t + 1));
    const front = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void flushLogouts();
      if (Date.now() - sentAt.current > AGAIN_AFTER) setTurn((t) => t + 1);
    });
    return () => {
      token.remove();
      front.remove();
    };
  }, []);

  const serverPushes = config?.push === true;
  const lang = parent.lang;
  useEffect(() => {
    if (!canPush() || permission !== 'granted' || !serverPushes || (!person && !kids)) return;
    let cancelled = false;
    void (async () => {
      const token = await expoPushToken();
      if (!token || cancelled) return;
      sentAt.current = Date.now();
      if (person) await registerPerson(token);
      else for (const kid of kids.split(',')) await registerChild(kid.slice(kid.indexOf(':') + 1), token, lang);
    })();
    return () => {
      cancelled = true;
    };
  }, [permission, serverPushes, person, kids, lang, turn]);

  // --- A tapped notification ---
  // Kept until the app can act on it: a tap may be what started the app, and
  // then the session is still being read.
  const [tapped, setTapped] = useState<{ id: string; data: Data } | null>(null);
  const done = useRef<string | null>(null);
  useEffect(() => {
    const N = notifications();
    if (!N) return;
    const take = (r: ReturnType<typeof N.getLastNotificationResponse>) => {
      if (!r || r.actionIdentifier !== N.DEFAULT_ACTION_IDENTIFIER) return;
      const id = r.notification.request.identifier;
      if (done.current === id) return;
      setTapped({ id, data: dataOf(r.notification.request.content) });
    };
    take(N.getLastNotificationResponse());
    const sub = N.addNotificationResponseReceivedListener(take);
    return () => sub.remove();
  }, []);

  const select = parent.select;
  useEffect(() => {
    if (!tapped || !ready || status === 'loading' || done.current === tapped.id) return;
    // Signed in, but who is not known yet: wait for it.
    if (signedIn && !person) return;
    const settle = () => {
      done.current = tapped.id;
      setTapped(null);
      notifications()?.clearLastNotificationResponse();
    };
    const whose = tapped.data.for ?? '';
    if (person) {
      // Someone else's (the phone changed hands since): leave it alone.
      if (whose && whose !== person) return settle();
      if (tapped.data.nid) {
        api
          .PUT('/v1/me/notifications/read', { body: { ids: [tapped.data.nid] } })
          .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
          .catch(() => {});
      }
      const href = hrefForLink(tapped.data.link, me!.kind === 'teacher' ? 'teacher' : 'student', { arena: hasArena(me) }) ?? '/notifications';
      settle();
      // After this render: the signed-in screens are there to push onto. (Not
      // cancelled on cleanup: settling re-runs this effect at once.)
      setTimeout(() => router.push(href), 0);
      return;
    }
    if (parentMode) {
      const child = whose.startsWith('parent:') ? Number(whose.slice(7)) : NaN;
      if (!kids.split(',').some((k) => k.startsWith(`${child}:`))) return settle();
      select(child);
      const href = hrefForLink(tapped.data.link, 'parent', { child }) ?? '/parent/notifications';
      settle();
      // The page may be open already, from before what it is told about.
      void queryClient.invalidateQueries({ predicate: (q) => isParentPage(q.queryKey) });
      setTimeout(() => openForParent(href), 0);
      return;
    }
    // Nobody is signed in here any more.
    settle();
  }, [tapped, ready, status, signedIn, person, parentMode, kids, me, select, queryClient]);

  // --- The app icon's number: the unread count of whoever the phone shows ---
  // Each in its own component: the hooks fetch, and must not while nobody of
  // that kind is here.
  if (!canPush()) return null;
  if (person) return <PersonBadge />;
  // A parent's list exists only on a server that pushes.
  if (parentMode) return serverPushes ? <ParentBadge /> : null;
  return <Badge count={status === 'loading' ? undefined : 0} />;
}

function PersonBadge() {
  return <Badge count={useNotifications().data?.unread} />;
}

function ParentBadge() {
  return <Badge count={useParentUnread()} />;
}

function Badge({ count }: { /** Unknown yet: the number stays as it is. */ count: number | undefined }) {
  useEffect(() => {
    if (count == null) return;
    notifications()
      ?.setBadgeCountAsync(count)
      .catch(() => {});
  }, [count]);
  return null;
}
