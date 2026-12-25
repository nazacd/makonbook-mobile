import { router } from 'expo-router';
import { ChevronRight, LifeBuoy } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ErrorState, Skeleton } from '@/components/States';
import { roomText, untilText } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { usePlanner } from '@/lib/api/support';
import { useNow } from '@/lib/clock';
import { schoolClock, schoolDate } from '@/lib/schedule';

/** Today's support lessons and who is waiting for one, on the Today of a support teacher without groups; opens the planner. */
export function SupportToday() {
  const colors = useColors();
  const now = useNow();
  const q = usePlanner();
  const p = q.data;
  const today = schoolDate(now);
  const sessions = (p?.sessions ?? []).filter((s) => schoolDate(Date.parse(s.starts_at)) === today);
  const next = p?.sessions.find((s) => schoolDate(Date.parse(s.starts_at)) > today);
  const waiting = p?.waiting.reduce((n, w) => n + w.requests.length, 0) ?? 0;
  const rows = sessions.map((s) => ({ id: s.id, time: schoolClock(Date.parse(s.starts_at)), topic: s.topic.name, about: [s.room && roomText(s.room), `${s.taken} of ${s.capacity} places taken`].filter(Boolean).join(' · ') }));
  const nothing = next ? `Nothing today. Next: ${next.topic.name}, ${untilText(next.starts_at, now).replace(/^(Tomorrow|In)/, (w) => w.toLowerCase())}.` : 'Nothing planned.';
  const asking = waiting > 0 ? `${waiting} ${waiting === 1 ? 'student' : 'students'} waiting for a time` : null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon as={LifeBuoy} size={17} color={colors.accent} />
        <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
          Support lessons
        </Text>
      </View>
      {q.isPending ? (
        <Skeleton height={84} radius={16} />
      ) : !p ? (
        <ErrorState title="Couldn’t load your support lessons" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <Card padding={14} onPress={() => router.push('/support')} accessibilityLabel={`${rows.length > 0 ? rows.map((r) => `${r.time}, ${r.topic}, ${r.about}`).join('. ') : nothing}${asking ? ` ${asking}.` : ''} Opens support lessons`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1, gap: 10 }}>
              {rows.map((r) => (
                <View key={r.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <Text variant="headline" style={{ width: 52, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                    {r.time}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text variant="headline" style={{ color: colors.ink }}>
                      {r.topic}
                    </Text>
                    <Text variant="subhead" style={{ color: colors.ink2 }}>
                      {r.about}
                    </Text>
                  </View>
                </View>
              ))}
              {rows.length === 0 && (
                <Text variant="subhead" style={{ color: colors.ink2 }}>
                  {nothing}
                </Text>
              )}
              {asking && (
                <View style={{ alignItems: 'flex-start' }}>
                  <Chip label={asking} tone="watch" />
                </View>
              )}
            </View>
            <Icon as={ChevronRight} size={18} color={colors.ink3} />
          </View>
        </Card>
      )}
    </View>
  );
}
