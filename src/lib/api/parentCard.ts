import { useMutation, useQueryClient } from '@tanstack/react-query';

import { request } from './client';
import { meQueryKey, useMe } from './queries';
import type { Profile } from './types';

// What parents of a teacher's students see of them (the API's section on the
// parents' app): the phone number the school has, the portrait, and the
// Telegram username the teacher gives themselves. That one takes two steps, so
// that nobody sends parents to a stranger: saved, then opened and confirmed;
// only then parents see it. An older API sends no card, and nothing of it shows.

export type TeacherCard = NonNullable<Profile['parent_card']>;

export function useTeacherCard(): TeacherCard | null {
  return useMe().data?.parent_card ?? null;
}

/** "Yes, this is me", after its page was opened. When another one is saved by now (another phone), the profile is read again. */
export function useConfirmTelegram() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => request<Profile>('POST', '/v1/me/telegram-username/confirm', { username }),
    onSuccess: (me) => queryClient.setQueryData(meQueryKey, me),
    onError: () => void queryClient.invalidateQueries({ queryKey: meQueryKey }),
  });
}

/** With or without @, or a t.me link; null takes it away. */
export function useSetTelegram() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string | null) => request<Profile>('PUT', '/v1/me/telegram-username', { username }),
    onSuccess: (me) => queryClient.setQueryData(meQueryKey, me),
  });
}
