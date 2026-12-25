import { Redirect } from 'expo-router';
import { Crown } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { ConnectionLine } from '@/components/ConnectionLine';
import { RatingView, type RatingWords } from '@/components/rating/RatingView';
import { TeacherRating } from '@/components/rating/teacher/TeacherRating';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { supportOnly, useMe } from '@/lib/api/queries';
import { useMyRating, type MyRating } from '@/lib/api/rating';
import { weekWords } from '@/lib/rating/week';
import { formatDate } from '@/lib/schedule';

// Rating (the API's spec 29; the web's /rating): what the teachers think of
// the student's lessons, month by month, with the term grades. One signal,
// next to the scores. For students in the school's groups. Teachers get the
// lesson sheet at the same address (components/rating/teacher).

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What stands between the student and a place, in words. */
function toPlace(d: MyRating): string {
  const { min_ratings, min_groups } = d.rules;
  const counting = d.mine.groups.filter((g) => g.qualifies).length;
  if (d.mine.groups.length === 0) return `A place on the board takes ${min_ratings} ratings in each of ${min_groups} groups this month.`;
  const close = d.mine.groups.filter((g) => !g.qualifies);
  if (counting + close.length >= min_groups && close.length > 0) {
    const g = close[0]!;
    const more = min_ratings - g.ratings;
    return `${counting} of ${min_groups} groups count so far. ${plural(more, 'more rating', 'more ratings')} in ${g.group_name} and that one counts too.`;
  }
  return `A place takes ${min_groups} groups with ${min_ratings} ratings each this month. ${counting === 0 ? 'None counts yet.' : `${counting} counts so far.`}`;
}

const WORDS: RatingWords = {
  monthName: (month) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  day: formatDate,
  ratings: (n) => plural(n, 'rating', 'ratings'),
  of10: 'of 10',
  onBoard: (participants) => `of ${participants} on the board`,
  meanNote: 'The mean of your groups that count this month.',
  hidden: { title: 'Not shown on the board', body: 'The office keeps your name off the board. Your figure and your lessons are still here for you.' },
  notYet: 'Not on the board yet',
  none: 'No ratings yet this month',
  toPlace,
  teachersRate: (weekly) => (weekly ? 'Your teachers rate you once a week.' : 'Your teachers rate each lesson.'),
  weeks: 'Week by week',
  week: weekWords,
  of5: 'of 5',
  fromLessons: 'from the lessons',
  five: 'The five things',
  criteria: {
    homework: { label: 'Homework', short: 'HW', about: 'Done, on time and with care' },
    progress: { label: 'Progress', short: 'PR', about: 'Getting better from lesson to lesson' },
    activity: { label: 'Activity', short: 'AC', about: 'Taking part in the lesson' },
    attendance: { label: 'Attendance', short: 'AT', about: 'There, and on time' },
    behavior: { label: 'Behavior', short: 'BE', about: 'Focus and respect in class' },
  },
  from: 'Where it comes from',
  fromEmpty: 'Nothing yet this month. It fills in by itself after your teachers rate a lesson.',
  counts: 'so it counts',
  moreToCount: (n) => `${n} more to count`,
  weighs: 'In each group the newest lesson weighs most, so one hard day doesn’t decide the month.',
  terms: 'Term grades',
  official: 'Official results',
  term: (term, year) => `${term === 'monthly' ? 'Monthly exam' : term === 'midterm' ? 'Mid-term' : 'Final'} ${year}`,
  of: (max) => `of ${max}`,
  board: 'The board',
  you: 'you',
  boardEmpty: (ratings, groups) => `Nobody has a place yet this month. It takes ${ratings} ratings in each of ${groups} groups.`,
  boardFoot: (shown, participants) => `${participants > shown ? `The first ${shown} of ${participants} with a place.` : `${participants} with a place this month.`} Names are a first name and an initial.`,
  youAre: (rank, rating) => `You’re #${rank} with ${rating}.`,
  lessons: 'Lesson by lesson',
  thisMonth: (n) => `${n} this month`,
  noLessons: (month) => `No lessons rated in ${month}.`,
  by: (date, teacher, comment) => `${date} by ${teacher}${comment ? ', with a comment' : ''}`,
  showAll: (n) => `Show all ${n}`,
  showFewer: 'Show fewer',
};

export default function RatingScreen() {
  const me = useMe().data;
  // A support teacher without groups has nothing to rate: a link to it lands on Today.
  if (supportOnly(me)) return <Redirect href="/" />;
  return me?.kind === 'teacher' ? <TeacherRating me={me} /> : <StudentRating />;
}

function StudentRating() {
  const colors = useColors();
  const [month, setMonth] = useState<string | null>(null);
  const q = useMyRating(month);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isPlaceholderData} onRefresh={() => void q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <ConnectionLine />
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        What your teachers think of your lessons, month by month. One signal, next to your scores.
      </Text>
      {q.isPending ? (
        <View style={{ gap: 14 }}>
          {[150, 320, 140].map((h) => (
            <Skeleton key={h} height={h} radius={16} />
          ))}
        </View>
      ) : !q.data ? (
        q.error instanceof ApiError && q.error.code === 'enrolled_only' ? (
          <EmptyState icon={Crown} title="For SATMAKON students" message="The teachers’ rating is for students in SATMAKON’s groups." />
        ) : (
          <ErrorState title="Your rating didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <RatingView d={q.data} words={WORDS} onMonth={setMonth} />
      )}
    </ScrollView>
  );
}
