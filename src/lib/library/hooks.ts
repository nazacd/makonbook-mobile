import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { booksOnPhone, downloadBook, removeBook } from './files';

const key = ['library', 'on-phone'] as const;

// What is on the phone changed: the screen in front reads it again now; the shelf, asleep under it, is left
// marked out of date and reads it again on waking (see "A sleeping screen goes stale silently" in AGENTS.md).
async function changed(queryClient: QueryClient) {
  await queryClient.invalidateQueries({ queryKey: key });
  await queryClient.invalidateQueries({ queryKey: key, refetchType: 'none' });
}

/** Which books are kept on this phone (their ids). */
export function useBooksOnPhone() {
  return useQuery({ queryKey: key, queryFn: () => booksOnPhone(), staleTime: Infinity });
}

/** Fetches a book onto the phone; `part` is how far it is, 0 to 1. */
export function useDownloadBook(id: string) {
  const queryClient = useQueryClient();
  const [part, setPart] = useState(0);
  const mutation = useMutation({
    mutationFn: () => downloadBook(id, setPart),
    onMutate: () => setPart(0),
    onSettled: () => changed(queryClient),
  });
  return { ...mutation, part };
}

export function useRemoveBook() {
  const queryClient = useQueryClient();
  return (id: string) => {
    removeBook(id);
    void changed(queryClient);
  };
}

/** "11 MB", "640 KB". */
export const fileSize = (bytes: number) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(bytes >= 1e7 ? 0 : 1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);
