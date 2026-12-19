import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/Button';
import { FoundationRun, placeOf } from '@/components/foundation/Run';
import { Notice } from '@/components/Notice';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useAttempt, useFoundationMap } from '@/lib/api/foundation';

// A practice of the Foundation course, full screen (components/foundation/Run):
// an own-pace set checked one exercise at a time, a test taken and handed in,
// or a test's result. It needs the connection: the server keeps every answer
// and marks it.
export default function FoundationAttemptScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useAttempt(id);
  const map = useFoundationMap();
  if (!q.data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        {q.isError ? (
          <>
            <View style={{ alignSelf: 'stretch' }}>
              <Notice tone="error" title="Couldn’t open it" message={q.error instanceof ApiError && q.error.status === 404 ? 'This practice isn’t here. It may belong to another account.' : describeError(q.error)} />
            </View>
            <Button label="Try again" onPress={() => q.refetch()} loading={q.isFetching} style={{ alignSelf: 'stretch' }} />
            <Button label="Back" variant="plain" onPress={() => (router.canGoBack() ? router.back() : router.replace('/foundation'))} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.accent} accessibilityLabel="Loading" />
        )}
      </View>
    );
  }
  return <FoundationRun a={q.data} where={placeOf(q.data, map.data)} />;
}
