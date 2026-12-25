import { ArrowLeft, CircleCheck, Users } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ConnectionLine } from '@/components/ConnectionLine';
import { Icon } from '@/components/Icon';
import { RatingBoard } from '@/components/rating/Board';
import { WeekTab } from '@/components/rating/week/WeekTab';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { monthName, useMissedRatings, useRatingBoard, uzs, type MissedRating, type RatingRules } from '@/lib/api/rating';
import type { Profile } from '@/lib/api/types';
import { useTeacherWeek } from '@/lib/api/week';
import { weekWords } from '@/lib/rating/week';
import { useNow } from '@/lib/clock';
import { parseClassName, teacherTitle } from '@/lib/groups';
import { formatDate, schoolDate } from '@/lib/schedule';

import { RateTab } from './Rate';

// The teacher's Rating (the API's spec 29; the web's screens/teacher/Rating):
// rate a lesson, look at the board, or see what was missed. A lesson is one
// sheet: the group's students, five scores each, saved together. Some lessons
// must be rated; what is left at the deadline is a fine (the Missed tab, 29.8).
// The API computes everything and tells the rules: nothing here repeats them.

type Tab = 'rate' | 'board' | 'missed';

export function TeacherRating({ me }: { me: Profile }) {
  const colors = useColors();
  const [tab, setTab] = useState<Tab>('rate');
  // Rated by the week or by the lesson: the API says (an older one doesn't know the week: by the lesson).
  const week = useTeacherWeek();
  const [oneLesson, setOneLesson] = useState(false);
  const toPay = useMissedRatings(null).data?.items.filter((i) => i.status === 'open').length;
  const top = (
    <View style={{ gap: 14 }}>
      <ConnectionLine />
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {week.on ? 'Rate each student once a week on five things. The weeks make a student’s month and their place on the board.' : 'Rate each lesson on five things. A month of ratings is a student’s figure and their place on the board.'}
      </Text>
      <SegmentedControl<Tab>
        accessibilityLabel="Rating"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'rate', label: 'Rate' },
          { value: 'board', label: 'The board' },
          { value: 'missed', label: 'Missed', count: toPay || undefined },
        ]}
      />
    </View>
  );
  if (tab === 'rate' && me.groups.length > 0 && (week.off || (week.on && oneLesson)))
    return (
      <RateTab
        groups={me.groups}
        top={
          <>
            {top}
            {week.on && <Button label="Back to the week" icon={ArrowLeft} variant="plain" onPress={() => setOneLesson(false)} style={{ alignSelf: 'flex-start' }} />}
          </>
        }
      />
    );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}>
      {top}
      {tab === 'board' ? <BoardTab /> : tab === 'missed' ? <MissedTab /> : me.groups.length > 0 ? week.on ? <WeekTab onLesson={() => setOneLesson(true)} /> : <Skeleton height={220} radius={16} /> : <EmptyState icon={Users} title="No groups yet" message="Your groups appear here once the office puts you on their schedule." />}
    </ScrollView>
  );
}

/** This month in school time and the five before it, newest first. */
function useLastMonths(): string[] {
  const current = schoolDate(useNow()).slice(0, 7);
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${current}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - i);
    return d.toISOString().slice(0, 7);
  });
}

function Months({ months, month, onMonth }: { months: string[]; month: string; onMonth: (m: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} accessibilityRole="radiogroup" accessibilityLabel="Month">
      {months.map((m) => (
        <Chip key={m} label={monthName(m)} selected={m === month} onPress={() => onMonth(m)} />
      ))}
    </ScrollView>
  );
}

function Heading({ children }: { children: string }) {
  const colors = useColors();
  return (
    <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
      {children}
    </Text>
  );
}

/** When a lesson's ratings are due, in words. */
const deadline = (rules: RatingRules) => (rules.edit_days === 0 ? 'on the lesson’s own day, before midnight' : `within ${rules.edit_days} ${rules.edit_days === 1 ? 'day' : 'days'} of the lesson`);

type Weekly = { week?: string | null; until?: string | null };
/** "Week of 4 to 10 Jan" for a week's fine; null for a lesson's. */
const weekOfItem = (i: MissedRating) => {
  const { week, until } = i as Weekly;
  return week && until ? `Week of ${weekWords(week, until)}` : null;
};
/** Whether the month is rated by the week: from the Monday the office chose. */
const weekly = (d: { month: string; rules: RatingRules }) => {
  const from = (d.rules as { weekly_from?: string | null }).weekly_from;
  return !!from && d.month >= from.slice(0, 7);
};

function BoardTab() {
  const colors = useColors();
  const months = useLastMonths();
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? months[0]!;
  const q = useRatingBoard(month);
  const d = q.data;
  return (
    <>
      <Heading>The school’s board</Heading>
      <Months months={months} month={month} onMonth={setPicked} />
      {q.isPending ? (
        <Skeleton height={260} radius={16} />
      ) : !d ? (
        <ErrorState title="The board didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <Card>
          <View style={{ opacity: q.isPlaceholderData ? 0.5 : 1 }}>
            <RatingBoard
              rows={d.board}
              words={{
                you: 'you',
                empty: `Nobody has a place yet this month. It takes ${d.rules.min_ratings} ratings in each of ${d.rules.min_groups} groups.`,
                foot: `${d.participants > d.board.length ? `The first ${d.board.length} of ${d.participants} with a place.` : `${d.participants} with a place this month.`} Names are a first name and an initial.`,
              }}
            />
          </View>
          {q.isError && (
            <Text variant="footnote" style={{ color: colors.bad, marginTop: 8 }}>
              {describeError(q.error)}
            </Text>
          )}
        </Card>
      )}
    </>
  );
}

// The teacher's own fines: every student of a lesson that had to be rated and
// wasn't by its deadline, lesson by lesson. The office waives a fine, not the
// teacher; a waived one stays in the list, struck from the sum.
function MissedTab() {
  const colors = useColors();
  const months = useLastMonths();
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? months[0]!;
  const q = useMissedRatings(month);
  const d = q.data;
  const lessons = new Map<string, MissedRating[]>();
  for (const i of d?.items ?? []) lessons.set(`${i.date}:${i.group_id}`, [...(lessons.get(`${i.date}:${i.group_id}`) ?? []), i]);
  const open = d?.items.filter((i) => i.status === 'open').length ?? 0;
  return (
    <>
      <Heading>Ratings that were due</Heading>
      <Months months={months} month={month} onMonth={setPicked} />
      {q.isPending ? (
        <Skeleton height={220} radius={16} />
      ) : !d ? (
        <ErrorState title="The list didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
      ) : (
        <View style={{ gap: 14, opacity: q.isPlaceholderData ? 0.5 : 1 }}>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {weekly(d) ? 'In the groups the office switched on, each student is rated once a week, by Sunday, 23:59.' : `In the groups the office switched on, the first ${d.rules.required_per_week} lessons of each week must be rated ${deadline(d.rules)}.`} Each student left without a rating is a fine of {uzs(d.rules.fine_uzs)}; teachers who share a {weekly(d) ? 'group' : 'lesson'} share its fines. The office can waive one.
          </Text>
          {d.items.length === 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 14, paddingVertical: 12 }}>
              <Icon as={CircleCheck} size={20} color={colors.good} />
              <Text variant="subhead" weight="semiBold" style={{ flex: 1, color: colors.good }}>
                Nothing missed in {monthName(d.month)}.
              </Text>
            </View>
          ) : (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Figure label="To pay" value={uzs(d.open_uzs)} bad={d.open_uzs > 0} wide />
                <Figure label="Not rated" value={String(open)} />
                <Figure label="Waived" value={String(d.items.length - open)} />
              </View>
              <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface }}>
                {[...lessons.values()].map((items, n) => {
                  const first = items[0]!;
                  const sum = items.reduce((total, i) => total + (i.status === 'open' ? i.share_uzs : 0), 0);
                  return (
                    <View key={`${first.date}:${first.group_id}`} style={{ gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: n > 0 ? 1 : 0, borderTopColor: colors.line }}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                        <View style={{ flex: 1 }}>
                          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                            {weekOfItem(first) ?? formatDate(first.date)}
                          </Text>
                          <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink2 }}>
                            {teacherTitle(parseClassName(first.group_name))}
                          </Text>
                        </View>
                        <Text style={{ fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: sum > 0 ? colors.ink : colors.ink3, fontVariant: ['tabular-nums'] }}>{uzs(sum)}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {items.map((i) => (
                          <View key={i.id} accessible accessibilityLabel={i.status === 'open' ? i.student_name : `${i.student_name}, waived`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: i.status === 'open' ? colors.watchTint : colors.surface2 }}>
                            <Text variant="caption" weight="bold" style={{ color: i.status === 'open' ? colors.watch : colors.ink2, textDecorationLine: i.status === 'open' ? 'none' : 'line-through' }}>
                              {i.student_name}
                            </Text>
                            {i.status === 'waived' && (
                              <Text variant="caption" weight="bold" style={{ color: colors.ink2 }}>
                                waived
                              </Text>
                            )}
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            </>
          )}
          {q.isError && (
            <Text variant="footnote" style={{ color: colors.bad }}>
              {describeError(q.error)}
            </Text>
          )}
        </View>
      )}
    </>
  );
}

function Figure({ label, value, bad = false, wide = false }: { label: string; value: string; bad?: boolean; wide?: boolean }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flex: wide ? 1.6 : 1, borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10 }}>
      <Text variant="micro" numberOfLines={1} style={{ color: colors.ink3 }}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.extraBold, fontSize: 19, lineHeight: 28, color: bad ? colors.bad : colors.ink, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}
