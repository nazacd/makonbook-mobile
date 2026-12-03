import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, BookOpenCheck, GraduationCap, LogIn, Map, Sparkles, Users, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import type { Emotion } from '@/components/mascot/Mako';
import { MakoSays } from '@/components/onboarding/MakoSays';
import { FocusTile, Panel, QuestionStep } from '@/components/onboarding/Questions';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useUniversities } from '@/lib/api/universities';
import { answered, QUESTIONS } from '@/lib/start/draft';
import { useStart, type Who } from '@/lib/start/store';

// The first run's questions: who is holding the phone, then (for someone new)
// the onboarding questions, one a screen. The answers are kept on the phone as
// they are given. A student of the school goes to sign in, where their plan
// already is; a parent goes to their child's code.

const MAKO: Record<Who | 'none', { line: string; emotion: Emotion }> = {
  none: { line: 'Hi, I’m Mako. Who am I talking to?', emotion: 'greet' },
  new: { line: 'A fresh start. Let’s draw your road.', emotion: 'happy' },
  enrolled: { line: 'One of ours! Then your plan is already waiting.', emotion: 'love' },
  parent: { line: 'Welcome. I’ll show you how your child is doing.', emotion: 'happy' },
};

export default function StartQuestions() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { state, patch, answer } = useStart();
  const universities = useUniversities();
  // The dream university is asked only when its list has loaded (it needs the connection).
  const steps = QUESTIONS.filter((q) => q !== 'dream' || universities.isSuccess);
  const { who, draft } = state;
  const name = state.step && steps.includes(state.step) ? state.step : null;
  const at = name ? steps.indexOf(name) : -1;
  const total = steps.length + 1;

  const go = (i: number) => {
    if (i < 0) patch({ step: null });
    else if (i >= steps.length) router.push('/start/check');
    else patch({ step: steps[i]! });
  };
  const next = () => go(at + 1);

  function choose(w: Who) {
    patch({ who: w });
  }
  function proceed() {
    if (who === 'parent') router.push('/parent-code');
    else if (who === 'enrolled') router.push('/sign-in');
    else go(0);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: insets.top + 56 }}>
        {/* Skipping keeps what was answered and goes to the account. */}
        {who === 'new' || who == null ? (
          <Tappable onPress={() => router.push('/start/account')} radius={999} surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line }} accessibilityRole="button" accessibilityLabel="Skip the questions">
            <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
              Skip
            </Text>
            <Icon as={ArrowRight} size={14} color={colors.ink2} />
          </Tappable>
        ) : (
          <View />
        )}
        {who !== 'enrolled' && who !== 'parent' && (
          <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${at + 2} of ${total}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {Array.from({ length: total }, (_, i) => (
              <View key={i} style={{ width: i === at + 1 ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i <= at + 1 ? colors.primary : colors.track }} />
            ))}
            <Text variant="caption" style={{ color: colors.ink2, marginLeft: 6, fontVariant: ['tabular-nums'] }}>
              {at + 2} of {total}
            </Text>
          </View>
        )}
      </View>

      <View style={{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
        {name ? (
          <QuestionStep name={name} draft={draft} answer={answer} next={next} />
        ) : (
          <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 16 }}>
            <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title, textAlign: 'center', paddingTop: 16 }}>
              Welcome to SATMAKON
            </Text>
            <MakoSays {...MAKO[who ?? 'none']} size={92} />
            <View style={{ gap: 10 }}>
              <FocusTile on={who === 'new'} onPress={() => choose('new')} icon={Sparkles} title="I’m new here" sub="Plan my road to the SAT" />
              <FocusTile on={who === 'enrolled'} onPress={() => choose('enrolled')} icon={GraduationCap} title="I study at SAT MAKON" sub="I have a login from the school" />
              <FocusTile on={who === 'parent'} onPress={() => choose('parent')} icon={Users} title="Ota-onalar uchun" sub="Для родителей · For parents" />
            </View>
            {who === 'enrolled' && (
              <Panel>
                <Waiting icon={Users}>Your group and your teacher</Waiting>
                <Waiting icon={BookOpenCheck}>Homework and test results</Waiting>
                <Waiting icon={Map} last>
                  The roadmap your teacher set
                </Waiting>
              </Panel>
            )}
          </ScrollView>
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
        {name ? (
          <>
            <Button label="Back" variant="plain" icon={ArrowLeft} onPress={() => go(at - 1)} />
            <View style={{ flex: 1 }}>
              {name === 'dream' ? (
                <Button label={draft.dream ? 'This is my dream' : 'I’m not sure yet'} variant={draft.dream ? 'primary' : 'secondary'} onPress={next} />
              ) : (
                <Button label="Continue" onPress={next} disabled={!answered(draft, name)} />
              )}
            </View>
          </>
        ) : (
          <View style={{ flex: 1, gap: 4 }}>
            <Button label={who === 'enrolled' ? 'Sign in' : who === 'parent' ? 'Davom etish' : 'Continue'} icon={who === 'enrolled' ? LogIn : undefined} onPress={proceed} disabled={!who} />
            {who === 'enrolled' && <Button label="I can’t sign in: set me up as new" variant="plain" onPress={() => choose('new')} />}
          </View>
        )}
      </View>
    </View>
  );
}

function Waiting({ icon, last = false, children }: { icon: LucideIcon; last?: boolean; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.lineSoft }}>
      <Icon as={icon} size={18} color={colors.accent} />
      <Text variant="callout" style={{ color: colors.ink }}>
        {children}
      </Text>
    </View>
  );
}
