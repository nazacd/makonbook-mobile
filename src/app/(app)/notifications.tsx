import { router } from 'expo-router';
import { Bell, BookOpenCheck, CheckCheck, Crown, Flame, LifeBuoy, ScrollText, Settings2, Swords, Trophy, FileText, UserCheck, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { PushOffer } from '@/components/push/PushOffer';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetHeader } from '@/components/SheetHeader';
import { SheetScroll } from '@/components/SheetScroll';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { useAppConfig } from '@/lib/api/accounts';
import { useNotifications, useReadNotifications, type Notification } from '@/lib/api/assignments';
import { describeError } from '@/lib/api/errors';
import { hasArena, supportOnly, useMe } from '@/lib/api/queries';
import { useNow } from '@/lib/clock';
import { hrefForLink } from '@/lib/push/route';
import { relativeDay, schoolClock, schoolDate } from '@/lib/schedule';

// Notifications (a sheet from the bell on Home and Today): what happened for
// the person (the API's spec 23.5): new work from a teacher, a rating, a term
// exam's time and results, a support lesson, and what the phone was pushed
// (spec 39). Opening one marks it read and goes to its screen; "Mark all
// read" clears the rest. The gear leads to what is pushed.
type Filter = 'all' | 'unread';

/** Each kind's icon, the web's own where it has one; a kind from a newer server gets the bell. */
const KIND_ICON: Record<string, LucideIcon> = {
  assignment: BookOpenCheck,
  homework: BookOpenCheck,
  rating: Crown,
  exam: ScrollText,
  support: LifeBuoy,
  arena: Swords,
  practice: FileText,
  competition: Trophy,
  reminder: Flame,
  attendance: UserCheck,
};

function when(iso: string, now: number): string {
  const t = Date.parse(iso);
  return schoolDate(t) === schoolDate(now) ? schoolClock(t) : relativeDay(t, now);
}

export default function NotificationsSheet() {
  const colors = useColors();
  const now = useNow();
  const [filter, setFilter] = useState<Filter>('all');
  const list = useNotifications();
  const read = useReadNotifications();
  const me = useMe().data;
  const role = me?.kind === 'teacher' ? 'teacher' : 'student';
  const arena = hasArena(me);
  const serverPushes = useAppConfig().data?.push === true;
  const unread = list.data?.unread ?? 0;
  const items = (list.data?.items ?? []).filter((n) => filter === 'all' || !n.read_at);

  // A notification's link is a path of the web app; the ones the phone has a screen for open it (lib/push/route).
  const open = (n: Notification) => {
    if (!n.read_at) read.mutate({ ids: [n.id] });
    const href = hrefForLink(n.link, role, { arena });
    if (!href) return;
    router.back();
    router.push(href);
  };

  return (
    <View style={{ flex: 1 }}>
      <View collapsable={false}>
        <SheetHeader title="Notifications" onClose={() => router.back()} />
        <View style={{ paddingHorizontal: 16, paddingBottom: 10, gap: 10 }}>
          <PushOffer />
          <SegmentedControl
            accessibilityLabel="Filter notifications"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: 'Unread', count: unread || undefined },
            ]}
          />
        </View>
      </View>
      <SheetScroll contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 32 }}>
        {list.isPending ? (
          <View style={{ gap: 8, padding: 8 }}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={64} radius={12} />
            ))}
          </View>
        ) : list.isError && !list.data ? (
          <View style={{ padding: 8 }}>
            <ErrorState title="Couldn’t load notifications" message={describeError(list.error)} onRetry={() => list.refetch()} retrying={list.isFetching} />
          </View>
        ) : items.length === 0 ? (
          <View style={{ paddingTop: 24, paddingHorizontal: 16 }}>
            <EmptyState picture="emptyNotifications" title={filter === 'unread' ? 'Nothing unread' : 'No notifications yet'} message={role === 'teacher' ? (supportOnly(me) ? 'Support requests show up here.' : 'Ratings due, re-check requests and support requests show up here.') : 'New work from your teachers, exam times and results, and your lessons show up here.'} />
          </View>
        ) : (
          <>
            {items.map((n) => (
              <Tappable
                key={n.id}
                onPress={() => open(n)}
                radius={12}
                surfaceStyle={{ flexDirection: 'row', gap: 12, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: n.read_at ? 'transparent' : withAlpha(colors.accent, 0.08) }}
                style={{ marginBottom: 2 }}
                accessibilityRole="button"
                accessibilityLabel={`${n.read_at ? '' : 'Unread. '}${n.title}. ${n.body} ${when(n.created_at, now)}`}
                accessibilityHint={hrefForLink(n.link, role, { arena }) ? 'Opens it' : n.read_at ? undefined : 'Marks it as read'}>
                <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
                  <Icon as={KIND_ICON[n.kind] ?? Bell} size={17} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <Text variant="subhead" weight={n.read_at ? 'medium' : 'bold'} style={{ flex: 1, color: colors.ink }}>
                      {n.title}
                    </Text>
                    <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                      {when(n.created_at, now)}
                    </Text>
                  </View>
                  {!!n.body && (
                    <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
                      {n.body}
                    </Text>
                  )}
                </View>
                {!n.read_at && <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: colors.accent }} />}
              </Tappable>
            ))}
            {unread > 0 && (
              <View style={{ alignItems: 'center', paddingTop: 8 }}>
                <Button label="Mark all read" variant="plain" icon={CheckCheck} onPress={() => read.mutate({ all: true })} loading={read.isPending && 'all' in (read.variables ?? {})} />
              </View>
            )}
          </>
        )}
        {serverPushes && (
        <View style={{ alignItems: 'center', paddingTop: 6 }}>
          <Pressable
            onPress={() => {
              router.back();
              router.push('/notification-settings');
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Notification settings"
            style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 22, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
            <Icon as={Settings2} size={17} color={colors.ink2} />
            <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
              What you’re notified about
            </Text>
          </Pressable>
        </View>
        )}
      </SheetScroll>
    </View>
  );
}
