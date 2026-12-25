import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Bell, BookOpenCheck, Crown, MessageSquareText, ScrollText, Settings2, UserCheck, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { PushOffer } from '@/components/push/PushOffer';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { useChildNotifications, useReadChildNotifications, type ParentNotification } from '@/lib/parent/hooks';
import { dateTimeIn, describeParentError } from '@/lib/parent/i18n';
import { useParent } from '@/lib/parent/session';
import { hrefForLink } from '@/lib/push/route';

// A parent's notifications for one child (the API's spec 39.6): the child was
// absent or late, a teacher's rating, a term exam's results, homework not
// done, the office's answer. In the parent's language. What was unread stays marked while the
// screen is open; leaving it marks everything read on this phone.

const ICON: Record<string, LucideIcon> = { attendance: UserCheck, rating: Crown, exam: ScrollText, office: MessageSquareText, homework: BookOpenCheck };

export default function ChildNotificationsScreen() {
  const colors = useColors();
  const { child } = useLocalSearchParams<{ child: string }>();
  const { t, lang, kids } = useParent();
  const kid = kids.find((k) => String(k.client_id) === child);
  const list = useChildNotifications(kid);
  const read = useReadChildNotifications(kid);
  const [pulling, setPulling] = useState(false);
  const items = list.data?.items ?? [];

  // The newest one seen here, and whether anything was unread: read when the screen closes.
  const newest = useRef<{ id: number; unread: boolean } | null>(null);
  useEffect(() => {
    const first = list.data?.items[0];
    if (first) newest.current = { id: first.id, unread: (list.data?.unread ?? 0) > 0 };
  }, [list.data]);
  const markRead = read.mutate;
  useEffect(
    () => () => {
      if (newest.current?.unread) markRead(newest.current.id);
    },
    [markRead],
  );

  const open = (n: ParentNotification) => {
    const href = kid ? hrefForLink(n.link, 'parent', { child: kid.client_id }) : null;
    // Its own list is where we are already.
    if (href && !(typeof href === 'object' && href.pathname === '/parent/notifications')) router.push(href);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 48, gap: 10 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            list.refetch().finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Stack.Screen
        options={{
          title: t.notifications,
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/parent/notification-settings', params: { child: child ?? '' } })}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t.notificationSettings}
              style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon as={Settings2} size={22} color={colors.accent} />
            </Pressable>
          ),
        }}
      />
      <View style={{ paddingHorizontal: 4 }}>
        <PushOffer words={{ title: t.pushOfferTitle, body: t.pushOfferBody, allow: t.pushAllow, notNow: t.pushNotNow }} />
      </View>
      {list.isPending ? (
        <View style={{ gap: 8, paddingHorizontal: 4 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={68} radius={14} />
          ))}
        </View>
      ) : list.isError && !list.data ? (
        <ErrorState title={t.loadFailed} message={describeParentError(t, list.error)} onRetry={() => void list.refetch()} retrying={list.isFetching} />
      ) : items.length === 0 ? (
        <View style={{ paddingTop: 28, paddingHorizontal: 12 }}>
          <EmptyState picture="emptyNotifications" title={t.noNotifications} message={t.noNotificationsBody} />
        </View>
      ) : (
        items.map((n) => {
          const opens = !!kid && !!hrefForLink(n.link, 'parent', { child: kid.client_id }) && !n.link?.startsWith('/parent/notifications');
          const when = dateTimeIn(lang, n.created_at);
          const row = (
            <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14, backgroundColor: n.read ? 'transparent' : withAlpha(colors.accent, 0.08) }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
                <Icon as={ICON[n.kind] ?? Bell} size={17} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="subhead" weight={n.read ? 'medium' : 'bold'} style={{ color: colors.ink }}>
                  {n.title}
                </Text>
                {!!n.body && (
                  <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
                    {n.body}
                  </Text>
                )}
                <Text variant="caption" weight="medium" style={{ color: colors.ink3, marginTop: 4 }}>
                  {when}
                </Text>
              </View>
              {!n.read && <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: colors.accent }} />}
            </View>
          );
          return opens ? (
            <Tappable key={n.id} onPress={() => open(n)} radius={14} accessibilityRole="button" accessibilityLabel={`${n.title}. ${n.body} ${when}`}>
              {row}
            </Tappable>
          ) : (
            <View key={n.id} accessible accessibilityLabel={`${n.title}. ${n.body} ${when}`}>
              {row}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}
