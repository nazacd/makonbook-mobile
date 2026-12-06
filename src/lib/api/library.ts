import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePerson } from '@/lib/practice/hooks';

import { api, API_URL, ApiError, authHeaders, buildPath } from './client';
import type { components } from './schema';

// The Library (makonbook-api docs/platform-spec.md §25): SAT MAKON's own
// books. Everyone signed in reads and downloads every book; each reader's
// page is remembered on the server, and a book's views are the people who
// have opened it.

type Schemas = components['schemas'];
export type Book = Schemas['LibraryBook'];

export const SUBJECT_LABEL: Record<Book['subject'], string> = { math: 'Math', english: 'Reading & Writing' };

const libraryKey = (person: string) => ['library', person] as const;

// The shelf is kept on the phone too: a book read once opens with no connection, and the shelf is the
// way to it. (It carries the reader's own pages, so it is kept per person.)
const stored = (person: string) => `@makonbook/library/${person}/shelf`;

async function readStored(person: string): Promise<Book[] | undefined> {
  try {
    const raw = await AsyncStorage.getItem(stored(person));
    return raw ? (JSON.parse(raw) as Book[]) : undefined;
  } catch {
    return undefined;
  }
}

export function useLibrary(enabled = true) {
  const person = usePerson();
  return useQuery({
    queryKey: libraryKey(person),
    enabled,
    queryFn: async () => {
      try {
        const books = (await api.GET('/v1/library')).books;
        AsyncStorage.setItem(stored(person), JSON.stringify(books)).catch(() => {});
        return books;
      } catch (e) {
        // Offline: the shelf as it last was, so the books on this phone can still be opened.
        const kept = e instanceof ApiError && e.transient ? await readStored(person) : undefined;
        if (kept) return kept;
        throw e;
      }
    },
  });
}

/**
 * Where a book's PDF is, and the header that opens it. The file is large and
 * goes straight to disk (expo-file-system's download), not through the client:
 * the reader opens the saved copy, so a book read once opens offline.
 */
export function bookFile(id: string): { url: string; headers: Record<string, string> } {
  return { url: API_URL + buildPath('/v1/library/{id}/file', { params: { path: { id } } }), headers: authHeaders() };
}

/** Remembers the reader's page; the first time, the book gains a view. */
export function useSaveProgress(id: string) {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (page: number) => api.PUT('/v1/library/{id}/progress', { params: { path: { id } }, body: { page } }),
    onSuccess: (progress) => {
      queryClient.setQueryData<Book[]>(libraryKey(person), (books) => books?.map((b) => (b.id === id ? { ...b, progress, views: b.views + (b.progress ? 0 : 1) } : b)));
      // The shelf is asleep under the reader and doesn't hear this: marked out of date, it reads again on waking.
      void queryClient.invalidateQueries({ queryKey: libraryKey(person), refetchType: 'none' });
      void queryClient.invalidateQueries({ queryKey: ['gamification'] }); // a day's reading earns XP (spec 27)
    },
  });
}
