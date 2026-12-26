import { router } from 'expo-router';
import { Bell, Plus, Settings, WifiOff } from 'lucide-react-native';
import { createContext, use, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { PARENT_BAR } from '@/components/parent/Tabs';
import { useBarColor } from '@/components/shell/TabBarSurface';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { useAppConfig } from '@/lib/api/accounts';
import { normalCase } from '@/lib/groups';
import { useChildNotifications } from '@/lib/parent/hooks';
import { describeParentError } from '@/lib/parent/i18n';
import { useParent } from '@/lib/parent/session';

// What the four pages of a parent's app share: the child's name on top (each
// child a button when there are several: one press changes the child), the
// bell and the settings; then the page, which can be pulled to read it again.

type Read = { data: unknown; isPending: boolean; isError: boolean; error: unknown; isFetching: boolean; refetch: () => Promise<unknown> };

/** Where a page scrolls: a line a notification leads to brings itself into view. */
const Scroller = createContext<{ to: (row: View) => void } | null>(null);

export function ParentPage({ title, q, children }: { /** The page's word, large. None on Home: its first sentence is the title. */ title?: string; q: Read; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bar = useBarColor();
  const { t } = useParent();
  const [pulling, setPulling] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const [scroller] = useState(() => ({
    to: (row: View) => {
      if (content.current) row.measureLayout(content.current, (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }), () => {});
    },
  }));
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Top />
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: (bar ? 0 : insets.bottom + PARENT_BAR) + 32 }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              void q.refetch().finally(() => setPulling(false));
            }}
            tintColor={colors.ink2}
            colors={[colors.accent]}
            progressBackgroundColor={colors.surface}
          />
        }>
        <View ref={content} collapsable={false} style={{ gap: 16 }}>
          {title && (
            <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title }}>
              {title}
            </Text>
          )}
          {q.isError && !!q.data && (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, backgroundColor: colors.surface2, padding: 12 }}>
              <Icon as={WifiOff} size={20} color={colors.ink2} />
              <Text variant="callout" style={{ flex: 1, color: colors.ink2 }}>
                {t.notFresh}
              </Text>
            </View>
          )}
          {q.data ? (
            <Scroller value={scroller}>{children}</Scroller>
          ) : q.isError ? (
            <ErrorState title={t.loadFailed} message={describeParentError(t, q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} retryLabel={t.tryAgain} />
          ) : (
            <>
              <Skeleton height={130} radius={20} />
              <Skeleton height={80} radius={16} />
              <Skeleton height={80} radius={16} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** A line a link led to: marked, and scrolled to once it is laid out. */
export function LinkedRow({ here, children }: { here: boolean; children: ReactNode }) {
  const colors = useColors();
  const scroller = use(Scroller);
  const row = useRef<View>(null) as RefObject<View | null>;
  useEffect(() => {
    if (!here) return;
    // After what is above it has taken its height.
    const timer = setTimeout(() => row.current && scroller?.to(row.current), 350);
    return () => clearTimeout(timer);
  }, [here, scroller]);
  return (
    <View ref={row} collapsable={false} style={here ? { borderRadius: 18, borderWidth: 2, borderColor: colors.accent, margin: -2 } : undefined}>
      {children}
    </View>
  );
}

function Top() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, kids, selected: kid, select } = useParent();
  // An older server knows no list of notifications: no bell.
  const serverPushes = useAppConfig().data?.push === true;
  const unread = useChildNotifications(serverPushes ? kid : undefined).data?.unread ?? 0;
  if (!kid) return null;
  return (
    <View style={{ paddingTop: insets.top + 6, paddingBottom: 6, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, gap: 4, minHeight: 56 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar kind="student" firstName={kid.first_name} lastName={kid.last_name} id={kid.client_id} size={44} />
          <Text variant="title3" numberOfLines={2} style={{ flex: 1, color: colors.ink }}>
            {normalCase(`${kid.first_name} ${kid.last_name}`)}
          </Text>
        </View>
        {serverPushes && (
          <Round icon={Bell} label={unread ? `${t.notifications}, ${unread}` : t.notifications} onPress={() => router.push('/parent/notifications')}>
            {unread > 0 && (
              <View style={{ position: 'absolute', top: 4, right: 3, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.bg }}>
                <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 11, lineHeight: 14, color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
                  {unread > 9 ? '9+' : unread}
                </Text>
              </View>
            )}
          </Round>
        )}
        <Round icon={Settings} label={t.settings} onPress={() => router.push('/parent/settings')} />
      </View>
      {kids.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel={t.chooseChild} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4, gap: 8 }}>
          {kids.map((k) => {
            const on = k.client_id === kid.client_id;
            return (
              <Pressable
                key={k.client_id}
                onPress={() => {
                  if (on) return;
                  haptics.selection();
                  select(k.client_id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 22, borderWidth: on ? 0 : 1.5, borderColor: colors.lineStrong, backgroundColor: on ? colors.primary : 'transparent', opacity: pressed ? 0.7 : 1 })}>
                <Text variant="headline" style={{ color: on ? colors.onPrimary : colors.ink }}>
                  {normalCase(k.first_name)}
                </Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => router.push('/parent/add')} accessibilityRole="button" accessibilityLabel={t.addChild} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' }}>
            <Icon as={Plus} size={20} color={colors.ink2} />
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

function Round({ icon, label, onPress, children }: { icon: typeof Bell; label: string; onPress: () => void; children?: ReactNode }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
      <Icon as={icon} size={25} color={colors.ink} />
      {children}
    </Pressable>
  );
}
