import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { Result } from '@/components/assessment/Result';
import { Run } from '@/components/assessment/Run';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useAssessment } from '@/lib/api/roadmaps';

// A level check, a homework set, a practice set from the question bank or a
// competition attempt, full screen: taken while it is open, then its result.
// It needs the connection: its questions and their pictures come from the
// server, which also keeps the answers and grades them.
export default function AssessmentScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const a = useAssessment(id);
  if (!a.data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        {a.isError ? (
          <>
            <View style={{ alignSelf: 'stretch' }}>
              <Notice tone="error" title="Couldn’t open it" message={describeError(a.error)} />
            </View>
            <Button label="Try again" onPress={() => a.refetch()} loading={a.isFetching} style={{ alignSelf: 'stretch' }} />
            <Button label="Back" variant="plain" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.accent} accessibilityLabel="Loading" />
        )}
      </View>
    );
  }
  // How far this phone's clock is from the server's, from when the copy was fetched.
  const skew = a.data.competition ? Date.parse(a.data.competition.server_time) - a.dataUpdatedAt : 0;
  return a.data.finished_at ? <Result a={a.data} /> : <Run key={a.data.id} a={a.data} skew={skew} />;
}
