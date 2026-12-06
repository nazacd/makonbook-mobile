import { router } from 'expo-router';
import { BookOpenCheck, CheckCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { assignedHref, kindOfSlug } from '@/components/assignments/AssignmentCard';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SheetHeader } from '@/components/SheetHeader';
import { SheetScroll } from '@/components/SheetScroll';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { useNotifications, useReadNotifications, type Notification } from '@/lib/api/assignments';
import { describeError } from '@/lib/api/errors';
import { useNow } from '@/lib/clock';
import { relativeDay, schoolClock, schoolDate } from '@/lib/schedule';

// Notifications (a sheet from the bell on Home): new homework, level checks
// and exams from the teachers (the API's spec 23.5). Opening one marks it
// read and goes to its list; "Mark all read" clears the rest.
type Filter = 'all' | 'unread';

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
  const unread = list.data?.unread ?? 0;
  const items = (list.data?.items ?? []).filter((n) => filter === 'all' || !n.read_at);

  // A notification's link is a path of the web app; the ones the phone has a screen for open it.
  const open = (n: Notification) => {
    if (!n.read_at) read.mutate({ ids: [n.id] });
    const kind = n.link ? kindOfSlug(n.link.replace(/^\//, '').split(/[/?#]/)[0] ?? '') : null;
    if (!kind) return;
    router.back();
    router.push(assignedHref(kind));
  };

  return (
    <View style={{ flex: 1 }}>
      <View collapsable={false}>
        <SheetHeader title="Notifications" onClose={() => router.back()} />
        <View style={{ paddingHorizontal: 16, paddingBottom: 10, gap: 10 }}>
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
            <EmptyState picture="emptyNotifications" title={filter === 'unread' ? 'Nothing unread' : 'No notifications yet'} message="New homework, level checks and exams from your teachers show up here." />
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
                accessibilityHint={n.link ? 'Opens it' : n.read_at ? undefined : 'Marks it as read'}>
                <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
                  <Icon as={BookOpenCheck} size={17} color={colors.accent} />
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
      </SheetScroll>
    </View>
  );
}
