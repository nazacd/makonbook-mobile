import { router } from 'expo-router';
import { ChevronRight, Star } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useKickOn, useRatingQueue, useTeacherWeek } from '@/lib/api/week';
import { groupsLeft, untilWords, weekWords } from '@/lib/rating/week';

import { RatingNotes } from './Notes';
import { students, titleOf } from './words';

/**
 * "Rate this week", on a teacher's Today while a student who must be rated
 * isn't: one press opens the next group with someone missing. A week before
 * this one that is still open (the office may leave extra days) comes first:
 * it closes first. Gone when nothing is missing, and before weekly ratings.
 */
export function WeekToday() {
  const { q, on } = useTeacherWeek();
  const queue = useRatingQueue();
  useKickOn(q.dataUpdatedAt);
  const t = q.data;
  if (!t || !on) return null;
  const earlier = t.open_weeks.filter((w) => w.week < t.week && w.missing > 0).reverse();
  return (
    <>
      <RatingNotes notes={queue.notes} />
      {earlier.map((w) => (
        <LeftCard key={w.week} week={w.week} />
      ))}
      <LeftCard week={null} />
    </>
  );
}

function LeftCard({ week }: { /** null: this week. */ week: string | null }) {
  const colors = useColors();
  const { q } = useTeacherWeek(week);
  const queue = useRatingQueue();
  const t = q.data;
  const left = t ? groupsLeft(t, queue) : [];
  const n = left.reduce((sum, g) => sum + g.missing, 0);
  if (!t || n === 0) return null;
  const title = week ? `Rate the week of ${weekWords(t.week, t.until)}` : 'Rate this week';
  const line = `${students(n)} left in ${left.length === 1 ? titleOf(left[0]!) : `${left.length} groups`}`;
  const until = `until ${untilWords(t.closes_on)}`;
  return (
    <Card tint="amber" padding={14} onPress={() => router.push({ pathname: '/rate-week/[group]', params: { group: String(left[0]!.id), week: t.week } })} accessibilityLabel={`${title}. ${line}, ${until}. Opens ${titleOf(left[0]!)}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.watchTint }}>
          <Icon as={Star} size={22} color={colors.watch} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title3" style={{ color: colors.ink }}>
            {title}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {line}
          </Text>
          <Text variant="footnote" weight="semiBold" style={{ color: colors.watch }}>
            {until}
          </Text>
        </View>
        <Icon as={ChevronRight} size={18} color={colors.ink3} />
      </View>
    </Card>
  );
}
