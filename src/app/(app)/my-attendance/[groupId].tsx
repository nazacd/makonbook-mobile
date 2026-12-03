import { Stack, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';

import { attendanceBand } from '@/components/AttendanceBar';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { ListRow } from '@/components/ListRow';
import { ProgressBar } from '@/components/Progress';
import { Section } from '@/components/Section';
import { Stat } from '@/components/Stat';
import { MARK_LABEL } from '@/components/StateChip';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors, type Palette } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useMyAttendance } from '@/lib/api/attendance';
import { describeError } from '@/lib/api/errors';
import type { GroupAttendance } from '@/lib/api/types';
import { parseClassName } from '@/lib/groups';
import { formatDate } from '@/lib/schedule';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Days grouped by month, newest first, as they come from the API.
function byMonth(days: GroupAttendance['days']) {
  const out: { title: string; days: GroupAttendance['days'] }[] = [];
  for (const d of days) {
    const title = `${MONTHS[Number(d.date.slice(5, 7)) - 1]} ${d.date.slice(0, 4)}`;
    if (out.at(-1)?.title !== title) out.push({ title, days: [] });
    out.at(-1)!.days.push(d);
  }
  return out;
}

const TONE: Record<GroupAttendance['days'][number]['state'], ChipTone> = { present: 'good', late: 'watch', absent: 'bad' };

// A class's own screen: how attendance adds up, then every lesson by month,
// each with its mark.
export default function MyAttendanceScreen() {
  const colors = useColors();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const query = useMyAttendance();
  const group = query.data?.groups.find((g) => String(g.group_id) === groupId);
  const title = group ? parseClassName(group.group_name, group.discipline).title : 'Attendance';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 20 }}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <Stack.Screen options={{ title }} />

      {query.isPending ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={150} radius={20} />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={48} radius={12} />
          ))}
        </View>
      ) : query.isError && !query.data ? (
        <ErrorState title="Couldn’t load your attendance" message={describeError(query.error)} onRetry={() => query.refetch()} retrying={query.isFetching} />
      ) : !group || group.days.length === 0 ? (
        <View style={{ paddingTop: 32 }}>
          <EmptyState picture="emptyClasses" title="No lessons yet" message="Your lessons in this group appear here once they have taken place." />
        </View>
      ) : (
        <>
          <Overview group={group} />
          {byMonth(group.days).map((month) => (
            <Section key={month.title} title={month.title}>
              {month.days.map((d, i) => (
                <ListRow key={d.date} label={formatDate(d.date)} separator={i > 0} accessory={
                    <View>
                      <Chip label={MARK_LABEL[d.state]} tone={TONE[d.state]} />
                    </View>
                  }
                />
              ))}
            </Section>
          ))}
          <Text variant="footnote" style={{ color: colors.ink3, textAlign: 'center' }}>
            Something wrong? Ask your teacher.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

// The figure in its band's colour with its bar, then how the lessons split.
function Overview({ group }: { group: GroupAttendance }) {
  const colors = useColors();
  const { lessons, present, late, absent } = group.summary;
  const rate = (present + late) / lessons;
  const band = attendanceBand(rate);
  const tone: keyof Palette = band === 'bad' ? 'bad' : band === 'watch' ? 'watch' : 'good';
  const pct = Math.round(rate * 100);
  return (
    <Card tint="orange">
      <View accessible accessibilityLabel={`Attendance ${pct}%, ${present + late} of ${lessons} lessons`} style={{ gap: 10 }}>
        <Text style={{ fontFamily: fonts.extraBold, fontSize: 48, lineHeight: 54, letterSpacing: -1.4, color: colors[tone], fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
          {pct}%
        </Text>
        <ProgressBar value={rate} height={10} fill={band === 'bad' ? 'fillBad' : band === 'watch' ? 'fillWatch' : 'fillGood'} />
      </View>
      <View style={{ flexDirection: 'row', gap: 28, marginTop: 16 }}>
        <Stat value={present + late} label={`of ${lessons} attended`} size={22} />
        <Stat value={late} label="late" size={22} color={late > 0 ? colors.watch : undefined} />
        <Stat value={absent} label="absent" size={22} color={absent > 0 ? colors.bad : undefined} />
      </View>
      <Text variant="caption" weight="medium" selectable style={{ color: colors.ink3, marginTop: 14 }}>
        {group.group_name}
      </Text>
    </Card>
  );
}
