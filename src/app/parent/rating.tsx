import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { RatingView } from '@/components/rating/RatingView';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useChildRating } from '@/lib/parent/hooks';
import { describeParentError } from '@/lib/parent/i18n';
import { ratingWords } from '@/lib/parent/ratingWords';
import { useParent } from '@/lib/parent/session';

// A child's month of the teachers' rating and their term grades, as their
// parent reads it (the API's /v1/parent/rating: the same answer as the
// student's own page), in the parent's language. A notification about a new
// rating or an exam's result opens here.
export default function ChildRatingScreen() {
  const colors = useColors();
  const { child } = useLocalSearchParams<{ child: string }>();
  const { t, lang, kids } = useParent();
  const kid = kids.find((k) => String(k.client_id) === child);
  const [month, setMonth] = useState<string | null>(null);
  const q = useChildRating(kid, month);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isPlaceholderData} onRefresh={() => void q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <Stack.Screen options={{ title: t.ratingTitle }} />
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {t.ratingIntro}
      </Text>
      {q.isPending ? (
        <View style={{ gap: 14 }}>
          {[150, 320, 140].map((h) => (
            <Skeleton key={h} height={h} radius={16} />
          ))}
        </View>
      ) : !q.data ? (
        <ErrorState title={t.loadFailed} message={describeParentError(t, q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} retryLabel={t.retry} />
      ) : (
        <RatingView d={q.data} words={ratingWords(lang)} onMonth={setMonth} />
      )}
    </ScrollView>
  );
}
