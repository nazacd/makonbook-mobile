import { useMutation, useQueryClient } from '@tanstack/react-query';

import { request } from './client';
import { meQueryKey, useMe } from './queries';
import type { Profile } from './types';

// What parents of a teacher's students see of them (the API's section on the
// parents' app): the phone number the school has, the portrait, and the
// Telegram username the teacher gives themselves. Not in api/openapi.yaml yet;
// an older API sends no card, and then nothing of it shows.

export type TeacherCard = { phone: string | null; telegram_username: string | null; photo_url: string | null };

export function useTeacherCard(): TeacherCard | null {
  return (useMe().data as (Profile & { parent_card?: TeacherCard | null }) | undefined)?.parent_card ?? null;
}

/** With or without @, or a t.me link; null takes it away. */
export function useSetTelegram() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string | null) => request<Profile>('PUT', '/v1/me/telegram-username', { username }),
    onSuccess: (me) => queryClient.setQueryData(meQueryKey, me),
  });
}
