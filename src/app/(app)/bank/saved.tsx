import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useSavedQuestions, type Subject } from '@/lib/api/practiceSets';
import { useBegin } from '@/lib/practice/begin';

// The questions saved with the star while practising: open one, or practise
// a subject's together.

const NAME: Record<Subject, string> = { math: 'Math', english: 'Reading & Writing' };
const MATH_DOMAINS = ['Algebra', 'Advanced Math', 'Problem-Solving and Data Analysis', 'Geometry and Trigonometry'];
const OWN_PACE_MAX = 200;

export default function SavedQuestionsScreen() {
  const colors = useColors();
  const saved = useSavedQuestions();
  const { begin, busy, error } = useBegin();
  const list = saved.data ?? [];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        The questions you saved while practising. Open one, or practise them together.
      </Text>
      {error && <Notice tone="error" title="Couldn’t start the practice" message={error} />}
      {saved.isPending ? (
        <Skeleton height={200} radius={20} />
      ) : saved.isError && !saved.data ? (
        <ErrorState title="Couldn’t load your saved questions" message={describeError(saved.error)} onRetry={() => saved.refetch()} retrying={saved.isFetching} />
      ) : list.length === 0 ? (
        <View style={{ paddingTop: 24 }}>
          <EmptyState picture="emptySaved" title="Nothing saved yet" message="While you practise, save a question with the star to find it here." />
        </View>
      ) : (
        (['english', 'math'] as const).map((s) => {
          const qs = list.filter((q) => MATH_DOMAINS.includes(q.domain) === (s === 'math'));
          if (qs.length === 0) return null;
          return (
            <View key={s} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
                  {NAME[s]} · {qs.length}
                </Text>
                <Button label={`Practise all ${qs.length}`} variant="plain" disabled={busy} onPress={() => begin({ subject: s, question_ids: qs.map((q) => q.id).slice(0, OWN_PACE_MAX), mode: 'own_pace' })} />
              </View>
              <Card padding={0}>
                {qs.map((q, i) => (
                  <Tappable
                    key={q.id}
                    onPress={() => begin({ subject: s, question_ids: [q.id], mode: 'own_pace' })}
                    disabled={busy}
                    surfaceStyle={{ padding: 14, gap: 2, borderTopWidth: i ? 1 : 0, borderTopColor: colors.lineSoft }}
                    accessibilityRole="button"
                    accessibilityLabel={`${q.skill}${q.difficulty ? `, ${q.difficulty}` : ''}. ${q.preview}`}>
                    <Text variant="caption" style={{ color: colors.ink3 }}>
                      {q.skill}
                      {q.difficulty ? ` · ${q.difficulty}` : ''}
                    </Text>
                    <Text variant="subhead" numberOfLines={2} style={{ color: colors.ink }}>
                      {q.preview}
                    </Text>
                  </Tappable>
                ))}
              </Card>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}
