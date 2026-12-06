import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { useHomeHref } from '@/lib/navigation';
import { SessionProvider } from '@/lib/session-context';
import { levelResult } from '@/lib/start/levels';
import { useFirstRun, useStart } from '@/lib/start/store';
import type { PlacementSubject } from '@/lib/types';

export default function PlacementSubjectLayout() {
  const { subject } = useLocalSearchParams<{ subject: string }>();
  const home = useHomeHref();
  // Taken during the first run, the test's level is kept for the roadmap the
  // new account gets (lib/start/levels). Taken on its own, nothing is kept.
  const firstRun = useFirstRun();
  const { placed } = useStart();

  if (subject !== 'math' && subject !== 'english') {
    return <Redirect href={home} />;
  }

  return (
    <SessionProvider subject={subject as PlacementSubject} onSubmitted={firstRun ? (results) => placed(subject, levelResult(results, Date.now())) : undefined}>
      <Stack screenOptions={{ headerShown: false }} />
    </SessionProvider>
  );
}
