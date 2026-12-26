import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { needsPhone } from '@/lib/api/accounts';
import { useMe } from '@/lib/api/queries';
import { useSaveOnboarding } from '@/lib/api/roadmaps';
import { toAnswers } from '@/lib/start/draft';
import { placementOf } from '@/lib/start/levels';
import { useStart } from '@/lib/start/store';

// The first run's answers were given before there was an account. Once a free
// account is signed in on this phone (and through its own gates: the phone
// number, the password), they are sent, and the roadmap is built from them,
// once. If that fails they stay on the phone: Learn still offers the
// questions, filled in. An account the questions don't concern (the school's
// own, or one that answered before) drops them.
export function StartHandOff() {
  const colors = useColors();
  const me = useMe().data;
  const { ready, state, clear } = useStart();
  const save = useSaveOnboarding();

  const free = !!me && me.kind === 'student' && me.status === 'registered';
  const waiting = ready && state.who === 'new';
  const gated = !me || me.must_change_password || needsPhone(me);
  const answers = toAnswers(state.draft, placementOf(state.levels));
  const due = waiting && free && !gated && me.onboarded === false && !!answers;
  const stale = waiting && !!me && (!free || me.onboarded !== false);
  const { mutate, isIdle } = save;
  // A school account already has its courses. Only ask for SAT targets.
  const prompted = useRef<number | null>(null);
  useEffect(() => {
    if (!ready || gated || !me || me.kind !== 'student' || me.onboarded !== false || due || prompted.current === me.id) return;
    const id = requestAnimationFrame(() => {
      prompted.current = me.id;
      router.push(free ? '/onboarding' : '/goals');
    });
    return () => cancelAnimationFrame(id);
  }, [ready, gated, me, due, free]);

  useEffect(() => {
    if (stale) clear();
    else if (due && isIdle && answers) {
      mutate(answers, {
        onSuccess: () => {
          haptics.success();
          clear();
        },
      });
    }
    // `answers` is rebuilt each render from the same saved state: `due` says when it matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due, stale, isIdle]);

  if (!save.isPending) return null;
  return (
    <View accessibilityViewIsModal accessibilityLiveRegion="polite" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text variant="title" accessibilityRole="header" style={{ color: colors.title, marginTop: 8 }}>
        Building your road
      </Text>
      <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center' }}>
        {state.draft.dream ? `To ${state.draft.dream.name}, lesson by lesson.` : 'Lesson by lesson.'}
      </Text>
    </View>
  );
}
