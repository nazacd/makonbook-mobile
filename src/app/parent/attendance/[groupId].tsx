import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CalendarX, Check, Clock, X, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { attendanceBand } from '@/components/AttendanceBar';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { Section } from '@/components/Section';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors, type Palette } from '@/design/colors';
import { fonts } from '@/design/typography';
import type { GroupAttendance } from '@/lib/api/types';
import { parseClassName } from '@/lib/groups';
import { useChildAttendance } from '@/lib/parent/hooks';
import { dateIn, describeParentError, monthIn, type Lang } from '@/lib/parent/i18n';
import { useParent } from '@/lib/parent/session';

function byMonth(lang: Lang, days: GroupAttendance['days']) {
  const out: { title: string; days: GroupAttendance['days'] }[] = [];
  for (const d of days) {
    const title = monthIn(lang, d.date);
    if (out.at(-1)?.title !== title) out.push({ title, days: [] });
    out.at(-1)!.days.push(d);
  }
  return out;
}

const MARK: Record<GroupAttendance['days'][number]['state'], { icon: LucideIcon; tone: keyof Palette }> = {
  present: { icon: Check, tone: 'ink3' },
  late: { icon: Clock, tone: 'watch' },
  absent: { icon: X, tone: 'bad' },
};

// The child's attendance in one group, as the student sees their own
// (my-attendance/[groupId]), in the parent's language: a card with the figure
// in its band colour, the bar and how the lessons went; then every lesson, a
// month a group.
export default function ChildAttendanceScreen() {
  const colors = useColors();
  const { groupId, child } = useLocalSearchParams<{ groupId: string; child: string }>();
  const { t, lang, kids } = useParent();
  const kid = kids.find((k) => String(k.client_id) === child);
  const query = useChildAttendance(kid);
  const [pulling, setPulling] = useState(false);
  const group = query.data?.groups.find((g) => String(g.group_id) === groupId);
  const label = { present: t.present, late: t.late, absent: t.absent };

  return (
    <ScrollView
      className="flex-1 bg-brand"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            query.refetch().finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.ink]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Stack.Screen options={{ title: group ? parseClassName(group.group_name, group.discipline).title : t.attendance }} />

      {query.isPending ? (
        <View className="gap-3">
          <Skeleton width={120} height={56} />
          <Skeleton width={160} height={10} />
          <View style={{ height: 24 }} />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={20} />
          ))}
        </View>
      ) : query.isError ? (
        <ErrorState title={t.loadFailed} message={describeParentError(t, query.error)} onRetry={() => query.refetch()} retrying={query.isFetching} retryLabel={t.tryAgain} />
      ) : !group || group.days.length === 0 ? (
        <EmptyState icon={CalendarX} title={t.noLessons} message={t.noLessonsBody} />
      ) : (
        <>
          <Overview group={group} label={t.attendance} counts={{ present: t.presentTile, late: t.lateTile, absent: t.absentTile }} />
          {byMonth(lang, group.days).map((month) => (
            <Section key={month.title} title={month.title}>
              {month.days.map((d, i) => {
                const mark = MARK[d.state];
                return (
                  <View
                    key={d.date}
                    style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line }}
                    accessible
                    accessibilityLabel={`${dateIn(lang, d.date)}: ${label[d.state]}`}>
                    <Text variant="body" style={{ flex: 1, color: colors.ink }}>
                      {dateIn(lang, d.date)}
                    </Text>
                    <Icon as={mark.icon} size={16} color={colors[mark.tone]} strokeWidth={2} />
                    <Text variant="subhead" weight={d.state === 'present' ? undefined : 'semiBold'} style={{ color: d.state === 'present' ? colors.ink2 : colors[mark.tone] }}>
                      {label[d.state]}
                    </Text>
                  </View>
                );
              })}
            </Section>
          ))}
          <Text
            variant="footnote"
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/parent/report', params: { child: String(child) } })}
            weight="semiBold"
            style={{ color: colors.accent, paddingHorizontal: 4 }}>
            {t.attendanceSource}
          </Text>
        </>
      )}
    </ScrollView>
  );
}

// The figure in its band colour with the bar, and how the lessons went: came, late, missed.
function Overview({ group, label, counts }: { group: GroupAttendance; label: string; counts: { present: string; late: string; absent: string } }) {
  const colors = useColors();
  const { lessons, present, late, absent } = group.summary;
  const rate = (present + late) / Math.max(1, lessons);
  const band = attendanceBand(rate);
  const tone: keyof Palette = band === 'bad' ? 'bad' : band === 'watch' ? 'watch' : 'good';
  const pct = Math.round(rate * 100);
  return (
    <Card tint={band === 'bad' ? 'pink' : band === 'watch' ? 'amber' : 'green'}>
      <View accessible accessibilityLabel={`${label} ${pct}%`}>
        <Text variant="micro" style={{ color: colors.ink3 }}>
          {label}
        </Text>
        <Text style={{ fontFamily: fonts.extraBold, fontSize: 52, lineHeight: 58, letterSpacing: -1.2, color: colors[tone], fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
          {pct}%
        </Text>
        <View style={{ marginTop: 6 }}>
          <ProgressBar value={rate} height={8} fill={band === 'bad' ? 'fillBad' : band === 'watch' ? 'fillWatch' : 'fillGood'} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {(
          [
            [counts.present, present, colors.ink],
            [counts.late, late, late > 0 ? colors.watch : colors.ink],
            [counts.absent, absent, absent > 0 ? colors.bad : colors.ink],
          ] as const
        ).map(([word, n, color]) => (
          <View key={word} accessible accessibilityLabel={`${word}: ${n}`} style={{ flex: 1, alignItems: 'center', borderRadius: 12, backgroundColor: colors.surface2, paddingVertical: 8 }}>
            <Text variant="title3" maxFontSizeMultiplier={1.2} style={{ color, fontVariant: ['tabular-nums'] }}>
              {n}
            </Text>
            <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink2 }}>
              {word}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
