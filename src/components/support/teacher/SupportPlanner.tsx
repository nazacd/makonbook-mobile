import { router } from 'expo-router';
import { CalendarPlus, Check, LifeBuoy } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ConnectionLine } from '@/components/ConnectionLine';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useBookings } from '@/lib/api/bookings';
import { usePlanner, type SupportTopic } from '@/lib/api/support';
import { useNow } from '@/lib/clock';

import { Lessons, weekOfMoment } from './Agenda';
import { PlanSheet } from './sheets';
import { YourCard } from './YourCard';

// The support teacher's planner (the API's spec 36.4; the web's
// screens/teacher/SupportPlanner): who is waiting for which topic, the
// sessions week by week with their students (planned ones ahead, held and
// cancelled ones behind), and their card (the weekly hours students see, what
// they read, the ratings without names). The API checks every rule: sessions
// inside the hours and not over another, a student busy elsewhere keeps
// waiting, marks of who didn't come until a week after the end. Only for the
// teachers the office made support teachers; the others are told so.

type Tab = 'lessons' | 'card';

export function SupportPlanner() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const q = usePlanner();
  const [tab, setTab] = useState<Tab>('lessons');
  const [week, setWeek] = useState(0);
  const [planning, setPlanning] = useState<SupportTopic | 'any' | null>(null);
  const [planned, setPlanned] = useState<{ joined: number; clashed: number } | null>(null);
  const own = useBookings();
  const p = q.data;
  const waiting = p ? p.waiting.reduce((n, w) => n + w.requests.length, 0) : 0;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
        <ConnectionLine />
        {q.isPending ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={120} radius={16} />
            <Skeleton height={220} radius={16} />
          </View>
        ) : !p ? (
          q.error instanceof ApiError && q.error.code === 'not_support_teacher' ? (
            <EmptyState icon={LifeBuoy} title="For support teachers" message="The office chooses the support teachers. Ask them if you should be one." />
          ) : (
            <ErrorState title="Couldn’t load your planner" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
          )
        ) : (
          <>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              Students of {p.profile.office.name} ask you for help with a topic. Plan a time, and the ones waiting join it.
            </Text>
            {!p.profile.active && <Notice tone="warning" message="The office has turned your support lessons off for now: students don’t find you. What is planned stays planned." />}
            {planned && (
              <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 16, backgroundColor: colors.goodTint, paddingLeft: 14, paddingVertical: 4 }}>
                <View style={{ marginTop: 12 }}>
                  <Icon as={Check} size={18} color={colors.good} />
                </View>
                <Text variant="subhead" style={{ flex: 1, color: colors.ink, paddingVertical: 10 }}>
                  Planned. {planned.joined === 0 ? 'Nobody was waiting for it yet: new requests join it.' : `${planned.joined === 1 ? 'One student' : `${planned.joined} students`} joined and ${planned.joined === 1 ? 'was' : 'were'} told.`}
                  {planned.clashed > 0 && ` ${planned.clashed === 1 ? 'One student is' : `${planned.clashed} students are`} busy then and ${planned.clashed === 1 ? 'keeps' : 'keep'} waiting.`}
                </Text>
                <Pressable onPress={() => setPlanned(null)} accessibilityRole="button" accessibilityLabel="OK, hide this" style={{ minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
                    OK
                  </Text>
                </Pressable>
              </View>
            )}
            <SegmentedControl<Tab>
              accessibilityLabel="Show"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'lessons', label: 'Lessons', count: waiting + p.sessions.length },
                { value: 'card', label: 'Your card' },
              ]}
            />
            {/* A support teacher with groups of their own books for them too, with whoever the office gave them. */}
            {tab === 'lessons' && own.on && !!own.q.data?.support_teacher && <ListRow icon={LifeBuoy} label="Lessons you booked" subtitle={`With ${own.q.data.support_teacher.name}`} onPress={() => router.push('/support-bookings')} />}
            {tab === 'lessons' ? <Lessons p={p} week={week} onWeek={setWeek} onPlan={setPlanning} /> : <YourCard p={p} />}
          </>
        )}
      </ScrollView>
      {p && tab === 'lessons' && p.topics.length > 0 && (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface }}>
          <Button label="Plan a session" icon={CalendarPlus} onPress={() => setPlanning('any')} />
        </View>
      )}
      {p && planning && (
        <PlanSheet
          p={p}
          topic={planning === 'any' ? undefined : planning}
          onClose={() => setPlanning(null)}
          onPlanned={(r) => {
            setPlanning(null);
            setPlanned({ joined: r.joined, clashed: r.clashed });
            setTab('lessons');
            // The agenda turns to the week the new session is in.
            if (r.starts_at) setWeek(weekOfMoment(r.starts_at, now));
          }}
        />
      )}
    </View>
  );
}
