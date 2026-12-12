import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePerson } from '@/lib/practice/hooks';

import { api, type ResponseOf } from './client';

// What the person gets push notifications about (the API's spec 39.5). It
// follows the account, not the phone; the list of notifications is not
// affected by it.

export type NotificationSettings = ResponseOf<'/v1/me/notification-settings', 'get'>;

const key = (person: string) => ['notification-settings', person] as const;

export function useNotificationSettings(enabled = true) {
  const person = usePerson();
  return useQuery({ queryKey: key(person), enabled, queryFn: () => api.GET('/v1/me/notification-settings') });
}

/** Switches one category, or the quiet hours: shown at once, put back if the server refuses. */
export function useSaveNotificationSettings() {
  const person = usePerson();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: { category?: { id: string; enabled: boolean }; quiet_hours?: boolean }) =>
      api.PUT('/v1/me/notification-settings', { body: { categories: change.category ? [change.category] : undefined, quiet_hours: change.quiet_hours } }),
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: key(person) });
      const before = queryClient.getQueryData<NotificationSettings>(key(person));
      if (before) queryClient.setQueryData<NotificationSettings>(key(person), applyChange(before, change));
      return { before };
    },
    onError: (_e, _change, context) => {
      if (context?.before) queryClient.setQueryData(key(person), context.before);
    },
    onSuccess: (now) => queryClient.setQueryData(key(person), now),
  });
}

export function applyChange(s: NotificationSettings, change: { category?: { id: string; enabled: boolean }; quiet_hours?: boolean }): NotificationSettings {
  return {
    quiet_hours: change.quiet_hours ?? s.quiet_hours,
    categories: change.category ? s.categories.map((c) => (c.id === change.category!.id ? { ...c, enabled: change.category!.enabled } : c)) : s.categories,
  };
}
