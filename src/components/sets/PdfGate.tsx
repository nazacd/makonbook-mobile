import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useSyncExternalStore } from 'react';

import { useHomework } from '@/lib/api/sets';
import { useMe } from '@/lib/api/queries';
import { useAuth } from '@/lib/auth/session';
import { notify } from '@/lib/confirm';
import { useParent } from '@/lib/parent/session';
import { clearOpened, openedPdf, subscribeOpened } from '@/lib/sets/opened';
import { resumeUploads, setDraft, subscribeUploads, uploadsNow } from '@/lib/sets/upload';

// A teacher's PDFs, beside the navigator (it draws nothing): goes on sending
// what the closed app left, tells the lists when a PDF has arrived, and takes
// a PDF another app handed over (lib/sets/opened) to the import page. Anyone
// else who hands one over is told whom it is for: the app is in the phone's
// "Open with" list for everybody.

/** The address of the last file taken over. */
const LAST = '@makonbook/pdf-opened';

export function PdfGate({ ready }: { /** The navigator is drawing routes. */ ready: boolean }) {
  const queryClient = useQueryClient();
  const { status } = useAuth();
  const parent = useParent().kids.length > 0;
  const signedIn = status === 'signedIn';
  const me = useMe(signedIn).data;
  const { on, off, q } = useHomework();
  // No connection: the import page keeps the file and says so.
  const known = on || q.isError;
  const person = signedIn && me?.kind === 'teacher' ? `teacher-${me.id}` : null;

  useEffect(() => {
    if (person) void resumeUploads(person);
  }, [person]);

  // A PDF has arrived: its set is in the lists. Or the server takes none now: the lists say so.
  const told = useRef(new Set<string>());
  useEffect(
    () =>
      subscribeUploads(() => {
        for (const u of uploadsNow())
          if ((u.phase === 'done' || (u.phase === 'failed' && /^import_/.test(u.problem?.code ?? ''))) && !told.current.has(u.key + u.phase)) {
            told.current.add(u.key + u.phase);
            void queryClient.invalidateQueries({ queryKey: ['teacher-homework'] });
          }
      }),
    [queryClient],
  );

  const opened = useSyncExternalStore(subscribeOpened, openedPdf, openedPdf);
  useEffect(() => {
    if (!opened || !ready || status === 'loading' || (signedIn && !me)) return;
    if (!signedIn) {
      // It waits for a teacher to sign in; a parent has nothing to do with it.
      if (parent) clearOpened();
      notify({ title: 'Is this for homework?', message: parent ? 'Teachers can send a PDF here as homework. There is nothing to do with it in the parents’ app.' : 'Teachers can send a PDF here as homework. Sign in as a teacher, and it will be ready.' });
      return;
    }
    if (me!.kind !== 'teacher' || off) {
      clearOpened();
      notify({ title: 'This PDF can’t be used here', message: me!.kind === 'teacher' ? 'Homework from a PDF isn’t open for your account.' : 'Teachers can send a PDF here as homework. To read it, open it in another app.' });
      return;
    }
    if (!known) return;
    clearOpened();
    const last = AsyncStorage.getItem(LAST).catch(() => null);
    setDraft(opened).then(
      () => {
        void AsyncStorage.setItem(LAST, opened.uri).catch(() => {});
        if (opened.more > 0) notify({ title: 'One PDF at a time', message: 'We took the first one. Send the others after it.' });
        router.push('/homework/import');
      },
      async () => {
        // Android starts a closed app from its list of recent apps with the last file again, by then unreadable.
        if (opened.initial && (await last) === opened.uri) return;
        notify({ title: 'Couldn’t open the file', message: 'Save the PDF to your phone first, then choose it with “Import a PDF”.' });
      },
    );
  }, [opened, ready, status, signedIn, parent, me, known, off]);

  return null;
}
