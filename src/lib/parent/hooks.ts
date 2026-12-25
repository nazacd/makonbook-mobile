import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';

import { useParent, type SavedChild } from './session';
import type { MyRating } from '@/lib/api/rating';

import { ApiError } from '@/lib/api/client';

import type { ChildAttendance, ChildHomeworkCheck, ChildView, ParentReport } from './types';

// Server state of one child, as their parent sees it. Keys start with
// ['parent', client_id], so removing a child drops all of it.

export function useChildView(kid: SavedChild | undefined) {
  const { call } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, 'child'],
    queryFn: () => call<ChildView>(kid!, 'GET', '/v1/parent/child'),
    enabled: !!kid,
  });
}

export function useChildAttendance(kid: SavedChild | undefined) {
  const { call } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, 'attendance'],
    queryFn: () => call<ChildAttendance>(kid!, 'GET', '/v1/parent/attendance'),
    enabled: !!kid,
  });
}

export function useChildReports(kid: SavedChild | undefined) {
  const { call } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, 'reports'],
    queryFn: () => call<{ reports: ParentReport[] }>(kid!, 'GET', '/v1/parent/reports'),
    enabled: !!kid,
  });
}

export function useSendReport(kid: SavedChild | undefined) {
  const { call, lang } = useParent();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { message: string; group_id: number | null }) =>
      call<ParentReport>(kid!, 'POST', '/v1/parent/reports', { ...body, lang }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['parent', kid?.client_id, 'reports'] }),
  });
}

/** The child's month of teachers' ratings and their term grades (the API's spec 29 and 30): the student's own page, for their parent. */
export function useChildRating(kid: SavedChild | undefined, month: string | null) {
  const { call } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, 'rating', month],
    queryFn: () => call<MyRating>(kid!, 'GET', `/v1/parent/rating${month ? `?month=${month}` : ''}`),
    enabled: !!kid,
    placeholderData: (prev) => prev,
  });
}

// --- Notifications (the API's spec 39.6) ---

/** One row of a parent's list, in the language asked for. */
export type ParentNotification = {
  id: number;
  kind: string;
  title: string;
  body: string;
  /** Where it opens, in the phone's own paths: "/parent/attendance/7", "/parent/report". */
  link: string | null;
  created_at: string;
  read: boolean;
};
type ParentNotifications = { items: ParentNotification[]; unread: number };

const NOTIFICATIONS_EVERY = 5 * 60_000;

/** The child's homework checks of the last 60 days, newest first (the API's spec 43.3); 404 from an API without them. */
export function useChildHomework(kid: SavedChild | undefined) {
  const { call } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, 'homework'],
    queryFn: () => call<{ checks: ChildHomeworkCheck[] }>(kid!, 'GET', '/v1/parent/homework-checks'),
    enabled: !!kid,
    retry: (n, e) => n < 2 && e instanceof ApiError && e.transient,
  });
}

export function useChildNotifications(kid: SavedChild | undefined) {
  const { call, lang } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, 'notifications', lang],
    queryFn: () => call<ParentNotifications>(kid!, 'GET', `/v1/parent/notifications?lang=${lang}`),
    enabled: !!kid,
    refetchInterval: NOTIFICATIONS_EVERY,
  });
}

/** How many notifications this phone hasn't read, over all its children: the app icon's number, the bell's dot. */
export function useParentUnread(enabled = true): number {
  const { call, kids, lang } = useParent();
  return useQueries({
    queries: kids.map((kid) => ({
      queryKey: ['parent', kid.client_id, 'notifications', lang],
      queryFn: () => call<ParentNotifications>(kid, 'GET', `/v1/parent/notifications?lang=${lang}`),
      enabled,
      refetchInterval: NOTIFICATIONS_EVERY,
    })),
    combine: (results) => results.reduce((sum, r) => sum + (r.data?.unread ?? 0), 0),
  });
}

/** Everything up to a notification is read on this phone. */
export function useReadChildNotifications(kid: SavedChild | undefined) {
  const { call } = useParent();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (upto: number) => call<{ unread: number }>(kid!, 'PUT', '/v1/parent/notifications/read', { upto }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['parent', kid?.client_id, 'notifications'] }),
  });
}

/** What this phone is notified about, for one child. */
export type ChildNotificationSettings = { categories: { id: string; enabled: boolean }[]; quiet_hours: boolean };

export function useChildNotificationSettings(kid: SavedChild | undefined) {
  const { call } = useParent();
  return useQuery({
    queryKey: ['parent', kid?.client_id, 'notification-settings'],
    queryFn: () => call<ChildNotificationSettings>(kid!, 'GET', '/v1/parent/notification-settings'),
    enabled: !!kid,
  });
}

export function useSaveChildNotificationSettings(kid: SavedChild | undefined) {
  const { call } = useParent();
  const queryClient = useQueryClient();
  const key = ['parent', kid?.client_id, 'notification-settings'];
  return useMutation({
    mutationFn: (change: { category?: { id: string; enabled: boolean }; quiet_hours?: boolean }) =>
      call<ChildNotificationSettings>(kid!, 'PUT', '/v1/parent/notification-settings', { categories: change.category ? [change.category] : undefined, quiet_hours: change.quiet_hours }),
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<ChildNotificationSettings>(key);
      if (before) {
        queryClient.setQueryData<ChildNotificationSettings>(key, {
          quiet_hours: change.quiet_hours ?? before.quiet_hours,
          categories: change.category ? before.categories.map((c) => (c.id === change.category!.id ? { ...c, enabled: change.category!.enabled } : c)) : before.categories,
        });
      }
      return { before };
    },
    onError: (_e, _change, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
    },
    onSuccess: (now) => queryClient.setQueryData(key, now),
  });
}

