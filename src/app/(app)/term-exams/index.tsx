import { router } from 'expo-router';
import { ChevronRight, Clock, DoorOpen, ScrollText, Users, type LucideIcon } from 'lucide-react-native';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ConnectionLine } from '@/components/ConnectionLine';
import { Icon } from '@/components/Icon';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { DateLeaf, roomText, sittingTitle, sittingWhen, StateChip, untilText } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useMyExams } from '@/lib/api/termExams';
import { useNow } from '@/lib/clock';

// Mid-term and final exams (the API's spec 35; the web's /term-exams), sat on
// paper: the sittings to come (when, where, with which group), then each
// paper's result once the office publishes it. For students in the school's
// groups; a notification about an exam opens here. Teachers have no screen
// for exams: the examiners type and check the papers in the admin panel (D59).
export default function TermExamsScreen() {
  const colors = useColors();
  const now = useNow();
  const q = useMyExams();
  const list = q.data ?? [];
  const coming = list.filter((e) => e.state === 'upcoming' || e.state === 'in_progress').sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = list.filter((e) => e.state !== 'upcoming' && e.state !== 'in_progress').sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <ConnectionLine />
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Your mid-term and final exams on paper: when and where, then your results.
      </Text>
      {q.isPending ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={132} radius={16} />
          <Skeleton height={72} radius={16} />
        </View>
      ) : q.isError && !q.data ? (
        q.error instanceof ApiError && q.error.code === 'enrolled_only' ? (
          <EmptyState icon={ScrollText} title="For SATMAKON students" message="Mid-term and final exams are for students in SATMAKON’s groups." />
        ) : (
          <ErrorState title="Couldn’t load your exams" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : list.length === 0 ? (
        <EmptyState icon={ScrollText} title="No exams yet" message="When the office sets a mid-term or final exam for your group, it shows here with its time and room." />
      ) : (
        <>
          {coming.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
                Coming up
              </Text>
              {coming.map((e) => (
                <Card key={e.seat_id}>
                  <View style={{ flexDirection: 'row', gap: 14 }}>
                    <DateLeaf iso={e.starts_at} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="headline" style={{ color: colors.ink }}>
                        {sittingTitle(e)}
                      </Text>
                      <Text variant="footnote" style={{ color: colors.ink2 }}>
                        {e.exam.title}
                      </Text>
                      <View style={{ alignSelf: 'flex-start', marginTop: 6 }}>{e.state === 'in_progress' ? <Chip label="On now" tone="primary" /> : <Chip label={untilText(e.starts_at, now)} tone="info" />}</View>
                    </View>
                  </View>
                  <View style={{ gap: 6, marginTop: 12 }}>
                    <Fact icon={Clock} text={sittingWhen(e.starts_at, e.ends_at)} />
                    <Fact icon={DoorOpen} text={e.room ? roomText(e.room) : 'Room to be told'} />
                    <Fact icon={Users} text={e.group_name} />
                  </View>
                  <Text variant="footnote" style={{ color: colors.ink2, marginTop: 10 }}>
                    On paper, {e.minutes} minutes.
                  </Text>
                </Card>
              ))}
            </View>
          )}
          {past.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
                Results
              </Text>
              <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface }}>
                {past.map((e, i) => (
                  <Tappable
                    key={e.seat_id}
                    onPress={() => router.push({ pathname: '/term-exams/[seat]', params: { seat: String(e.seat_id) } })}
                    surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.line }}
                    accessibilityRole="button"
                    accessibilityLabel={`${sittingTitle(e)}, ${e.exam.title}, ${e.group_name}`}>
                    <DateLeaf iso={e.starts_at} muted />
                    <View style={{ flex: 1 }}>
                      <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                        {sittingTitle(e)}
                      </Text>
                      <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
                        {e.exam.title}, {e.group_name}
                      </Text>
                      <View style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                        <StateChip e={e} />
                      </View>
                    </View>
                    <Icon as={ChevronRight} size={18} color={colors.ink3} />
                  </Tappable>
                ))}
              </View>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function Fact({ icon, text }: { icon: LucideIcon; text: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon as={icon} size={16} color={colors.ink3} />
      <Text variant="subhead" style={{ color: colors.ink, flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}
