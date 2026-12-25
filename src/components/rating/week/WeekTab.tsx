import { router } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useKickOn, useRatingQueue, useTeacherWeek } from '@/lib/api/week';
import { formatDate } from '@/lib/schedule';
import type { WeekGroup } from '@/lib/rating/types';
import { missingIn, notCountedWords, untilWords, weekWords } from '@/lib/rating/week';

import { RatingNotes } from './Notes';
import { students, titleOf } from './words';

/** Rating by the week, first in the teacher's Rating: the groups with who is left, each opening its cards; one lesson can still be rated, behind a small link. */
export function WeekTab({ onLesson }: { onLesson: () => void }) {
  const colors = useColors();
  const now = useTeacherWeek();
  const [picked, setPicked] = useState<string | null>(null);
  const { q } = useTeacherWeek(picked);
  const queue = useRatingQueue();
  useKickOn(q.dataUpdatedAt);
  const t = q.data;
  const weeks = now.q.data?.open_weeks ?? [];
  const left = t ? t.groups.reduce((n, g) => n + missingIn(g, t.week, queue), 0) : 0;
  return (
    <View style={{ gap: 14 }}>
      <RatingNotes notes={queue.notes} />
      {weeks.length > 1 && (
        <View accessibilityRole="radiogroup" accessibilityLabel="Week" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {weeks.map((w) => (
            <Chip key={w.week} label={`${w.week === now.q.data!.this_week ? 'This week' : weekWords(w.week, w.until)}${w.missing > 0 ? ` · ${w.missing} left` : ''}`} selected={w.week === (t?.week ?? now.q.data!.week)} onPress={() => setPicked(w.week === now.q.data!.week ? null : w.week)} />
          ))}
        </View>
      )}
      {!t ? (
        q.isError ? (
          <ErrorState title="The week didn’t load" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : (
          [0, 1].map((i) => <Skeleton key={i} height={76} radius={16} />)
        )
      ) : (
        <>
          <View>
            <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
              {weekWords(t.week, t.until)}
            </Text>
            <Text variant="subhead" style={{ color: left > 0 ? colors.watch : colors.ink2 }}>
              {left > 0 ? `${students(left)} left, until ${untilWords(t.closes_on)}` : t.state === 'open' ? `Everyone who must be rated is. You can change a rating until ${untilWords(t.closes_on)}.` : 'This week is closed.'}
            </Text>
          </View>
          {t.groups.map((g) => (
            <GroupRow key={g.id} g={g} missing={missingIn(g, t.week, queue)} waiting={queue.waiting.filter((w) => w.group === g.id && w.week === t.week).length} onPress={() => router.push({ pathname: '/rate-week/[group]', params: { group: String(g.id), week: t.week } })} />
          ))}
        </>
      )}
      <Pressable onPress={onLesson} accessibilityRole="button" accessibilityLabel="Rate one lesson" style={({ pressed }) => ({ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, opacity: pressed ? 0.6 : 1 })}>
        <Text variant="footnote" weight="semiBold" style={{ color: colors.accent }}>
          Rate one lesson
        </Text>
      </Pressable>
    </View>
  );
}

function GroupRow({ g, missing, waiting, onPress }: { g: WeekGroup; missing: number; waiting: number; onPress: () => void }) {
  const colors = useColors();
  const idle = g.state === 'no_lessons' || g.state === 'not_open';
  const line = g.state === 'no_lessons' ? 'No lessons this week' : g.state === 'not_open' ? `Opens on ${g.opens_on ? formatDate(g.opens_on) : 'the first lesson'}` : `${Math.max(g.rated, 0)} of ${g.students} rated${g.required && !g.not_counted ? '' : `, ${g.not_counted ? notCountedWords(g.not_counted).replace(/^./, (c) => c.toLowerCase()) : 'not required'}`}`;
  return (
    <Pressable
      onPress={onPress}
      disabled={idle}
      accessibilityRole="button"
      accessibilityState={{ disabled: idle }}
      accessibilityLabel={`${titleOf(g)}. ${line}${missing > 0 ? `, ${missing} left` : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.surface, paddingHorizontal: 14, paddingVertical: 12, opacity: idle ? 0.6 : 1 })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline" style={{ color: colors.ink }}>
          {titleOf(g)}
        </Text>
        <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
          {line}
          {waiting > 0 ? ` · ${waiting} to send` : ''}
        </Text>
      </View>
      {missing > 0 ? <Chip label={`${missing} left`} tone="watch" /> : !idle && g.required && !g.not_counted && <Icon as={Check} size={18} strokeWidth={3} color={colors.good} />}
      {!idle && <Icon as={ChevronRight} size={18} color={colors.ink3} />}
    </Pressable>
  );
}
