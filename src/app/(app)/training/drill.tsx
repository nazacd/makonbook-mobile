import { router, useLocalSearchParams } from 'expo-router';
import { Calculator as CalculatorIcon, Dumbbell, Lightbulb, PartyPopper, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/assessment/Choice';
import { Button } from '@/components/Button';
import { CalculatorWidget } from '@/components/CalculatorWidget';
import { GridInInput } from '@/components/GridInInput';
import { Icon } from '@/components/Icon';
import { RichContent } from '@/components/practice/RichContent';
import { FixedTextScale, Text } from '@/components/Text';
import { AskLater } from '@/components/training/AskLater';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { isCorrect } from '@/lib/practice/grade';
import { useLocalAttempts, useUploadAttempts } from '@/lib/practice/hooks';
import { drillQueue, useAnswered, useMarkResolved, useResolved, type Answered, type DrillFilter } from '@/lib/practice/mistakes';
import { SUBJECT_LABEL } from '@/lib/practice/run';

// A Training Hall drill session, full screen: up to twenty questions to
// repair (a topic's, a subtopic's, or every mistake), one at a time. A right
// answer resolves the question for good; a skipped one can be tried again at
// the end. The list is fixed when the session starts, so resolving a
// question doesn't reshuffle what's ahead. It all happens on the phone.

const LETTERS = ['A', 'B', 'C', 'D'] as const;
/** Misses after which the explanation is offered. */
const HELP_AFTER = 2;

export default function DrillScreen() {
  const params = useLocalSearchParams<{ subject?: string; domain?: string; skill?: string }>();
  const filter: DrillFilter = { subject: params.subject === 'math' || params.subject === 'english' ? params.subject : undefined, domain: params.domain || undefined, skill: params.skill || undefined };
  const topic = filter.skill ?? filter.domain ?? 'Your mistakes';
  // Opened straight from Home, or on a phone that hasn't synced yet: bring in
  // the server's attempts first, then take the session's list.
  const sync = useUploadAttempts(true);
  const local = useLocalAttempts();
  const { answered, isPending } = useAnswered();
  const { resolved, ready } = useResolved();
  const [initial, setInitial] = useState<Answered[] | null>(null);
  const arrived = !isPending && ready && !sync.isPending && !local.isFetching;
  // Taken once, when everything has arrived (set while rendering, as React
  // allows for state derived from what just arrived); later syncs don't touch
  // a session under way.
  if (initial === null && arrived) setInitial(drillQueue(answered, resolved, filter));

  if (initial === null) {
    return (
      <Frame topic={topic} cleared={0} total={0}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" accessibilityLabel="Loading the questions" />
        </View>
      </Frame>
    );
  }
  return <Session initial={initial} topic={topic} />;
}

function Session({ initial, topic }: { initial: Answered[]; topic: string }) {
  const markResolved = useMarkResolved();
  const [order, setOrder] = useState(() => initial.map((a) => a.id));
  const [pos, setPos] = useState(0);
  const [cleared, setCleared] = useState<string[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [calculator, setCalculator] = useState(false);

  const current = initial.find((a) => a.id === order[pos]);
  const math = current?.subject === 'math';
  const clear = (id: string) => {
    markResolved(id);
    setCleared((c) => (c.includes(id) ? c : [...c, id]));
  };

  return (
    <Frame
      topic={topic}
      cleared={cleared.length}
      total={initial.length}
      tool={math ? { on: calculator, toggle: () => setCalculator((v) => !v) } : undefined}>
      {initial.length === 0 ? (
        <Ending icon={Dumbbell} good title="Nothing to drill here" text="Every question here is resolved, or no mock test has caught one yet. Clean slate." />
      ) : current ? (
        <DrillQuestion
          key={`${current.id}-${pos}`}
          item={current}
          number={pos + 1}
          remaining={initial.length - cleared.length}
          last={pos === order.length - 1}
          onCleared={() => clear(current.id)}
          onSkip={() => {
            setSkipped((s) => [...s, current.id]);
            setPos((p) => p + 1);
          }}
          onNext={() => setPos((p) => p + 1)}
        />
      ) : (
        <Ending
          icon={cleared.length ? PartyPopper : Dumbbell}
          good={cleared.length > 0}
          kicker="Session complete"
          title={`${cleared.length} / ${initial.length} cleared`}
          text={
            cleared.length === initial.length
              ? 'Every question in this session is resolved, and your mastery climbed with it.'
              : cleared.length > 0
                ? 'Nice work. Whatever is left stays in the Training Hall for your next session.'
                : 'Nothing resolved this time, and that’s fine. They’ll be waiting in the Training Hall.'
          }
          retry={
            skipped.length > 0
              ? {
                  label: `Try the ${skipped.length} skipped`,
                  onPress: () => {
                    setOrder(skipped);
                    setSkipped([]);
                    setPos(0);
                  },
                }
              : undefined
          }
        />
      )}
      <CalculatorWidget visible={!!math && calculator} onClose={() => setCalculator(false)} />
    </Frame>
  );
}

/** The full-screen frame: the topic, the calculator for Math, "x / n cleared", and Exit. */
function Frame({ topic, cleared, total, tool, children }: { topic: string; cleared: number; total: number; tool?: { on: boolean; toggle: () => void }; children: ReactNode }) {
  const colors = useColors();
  return (
    <FixedTextScale>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
          <View style={{ flex: 1 }}>
            <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 4, backgroundColor: colors.bar, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <Text variant="subhead" weight="semiBold" numberOfLines={1} accessibilityRole="header" style={{ flex: 1, color: colors.ink }}>
                {topic}
              </Text>
              {total > 0 && (
                <Text accessibilityLabel={`${cleared} of ${total} cleared`} variant="footnote" style={{ color: colors.ink3, paddingHorizontal: 6, fontVariant: ['tabular-nums'] }}>
                  {cleared} / {total}
                </Text>
              )}
              {tool && (
                <Pressable onPress={tool.toggle} hitSlop={4} accessibilityRole="button" accessibilityState={{ selected: tool.on }} accessibilityLabel="Calculator" style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: tool.on ? colors.accentTint : 'transparent' }}>
                  <Icon as={CalculatorIcon} size={21} color={tool.on ? colors.accent : colors.ink} />
                </Pressable>
              )}
              <Pressable onPress={() => router.back()} hitSlop={4} accessibilityRole="button" accessibilityLabel="Exit the session" style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.paper2 : 'transparent' })}>
                <Icon as={X} size={22} color={colors.ink} />
              </Pressable>
            </View>
            {total > 0 && (
              <View style={{ height: 3, backgroundColor: colors.track }}>
                <View style={{ height: 3, width: `${(cleared / total) * 100}%`, backgroundColor: colors.fillGood }} />
              </View>
            )}
            {children}
          </View>
        </SafeAreaView>
      </View>
    </FixedTextScale>
  );
}

function Ending({ icon, good, kicker, title, text, retry }: { icon: typeof Dumbbell; good: boolean; kicker?: string; title: string; text: string; retry?: { label: string; onPress: () => void } }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24, paddingBottom: insets.bottom + 24 }}>
      <View style={{ width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: good ? colors.goodTint : colors.accentTint, marginBottom: 8 }}>
        <Icon as={icon} size={30} color={good ? colors.good : colors.accent} />
      </View>
      {kicker && (
        <Text variant="micro" style={{ color: colors.ink3 }}>
          {kicker}
        </Text>
      )}
      <Text variant="title" accessibilityRole="header" style={{ color: colors.ink, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {title}
      </Text>
      <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center', maxWidth: 320 }}>
        {text}
      </Text>
      <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 20 }}>
        {retry && <Button label={retry.label} variant="secondary" onPress={retry.onPress} />}
        <Button label="Back to the Training Hall" onPress={() => router.back()} />
      </View>
    </View>
  );
}

// One question of a drill: "Question 1 · 4 remaining" with Ask later, the
// question (from its test's package), the response, then Skip and Check. A
// right answer says "Resolved" and offers the next; a wrong one shakes,
// strikes the pick out and says to try again; after two misses the
// explanation is on offer.
function DrillQuestion({ item, number, remaining, last, onCleared, onSkip, onNext }: { item: Answered; number: number; remaining: number; last: boolean; onCleared: () => void; onSkip: () => void; onNext: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const q = item.question;
  const images = item.pkg.images;
  const [answer, setAnswer] = useState('');
  const [struck, setStruck] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [why, setWhy] = useState(false);
  const x = useSharedValue(0);
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const shake = () => {
    if (reduceMotion) return;
    x.set(withSequence(withTiming(-7, { duration: 70 }), withTiming(6, { duration: 80 }), withTiming(-4, { duration: 80 }), withTiming(3, { duration: 80 }), withTiming(0, { duration: 80 })));
  };
  const check = () => {
    if (cleared) return onNext();
    if (!answer.trim()) return shake();
    if (isCorrect(q, answer)) {
      haptics.success();
      setCleared(true);
      onCleared();
    } else {
      haptics.error();
      setMisses((n) => n + 1);
      if (q.type === 'mcq') {
        setStruck((s) => [...s, answer]);
        setAnswer('');
      }
      shake();
    }
  };

  return (
    <>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text variant="micro" accessibilityLabel={`${SUBJECT_LABEL[item.subject]}, ${item.skill}: question ${number}, ${remaining} remaining`} style={{ color: colors.ink3 }}>
            Question {number} · {remaining} remaining
          </Text>
          <AskLater item={item} />
        </View>
        {!!q.passage && (
          <View style={{ borderRadius: 12, backgroundColor: colors.paper2, padding: 14 }}>
            <RichContent text={q.passage} images={images} />
          </View>
        )}
        <RichContent text={q.stem} images={images} fontSize={17} />

        <Text variant="micro" style={{ color: colors.ink3, marginTop: 4 }}>
          Your response
        </Text>
        <Animated.View style={shaking}>
          {q.type === 'mcq' && q.choices ? (
            <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Answer choices">
              {LETTERS.filter((l) => q.choices![l] != null).map((l) => (
                <Choice
                  key={l}
                  letter={l}
                  content={<RichContent text={q.choices![l]} images={images} displayMath />}
                  selected={!cleared && answer === l}
                  eliminated={!cleared && struck.includes(l)}
                  locked={cleared}
                  result={cleared && l === q.correct ? 'right' : undefined}
                  onSelect={() => setAnswer(l)}
                />
              ))}
            </View>
          ) : cleared ? (
            <Text variant="title3" style={{ color: colors.ink }}>
              {answer}
            </Text>
          ) : (
            <GridInInput value={answer} onChange={(v) => setAnswer(v.replace(/,/g, '.'))} />
          )}
        </Animated.View>

        <View accessibilityLiveRegion="polite">
          {cleared ? (
            <View style={{ borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 14, paddingVertical: 12 }}>
              <Text variant="subhead" weight="semiBold" style={{ color: colors.good }}>
                Resolved. This question is cleared.
              </Text>
            </View>
          ) : misses > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 12, backgroundColor: colors.badTint, paddingHorizontal: 14, paddingVertical: 8 }}>
              <Text variant="subhead" weight="semiBold" style={{ color: colors.bad, paddingVertical: 4 }}>
                Not quite. Try again.
              </Text>
              {misses >= HELP_AFTER && !why && <Button label="Show explanation" variant="plain" icon={Lightbulb} onPress={() => setWhy(true)} />}
            </View>
          ) : null}
        </View>

        {why && (
          <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 }}>
            <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink3 }}>
              Explanation
            </Text>
            <RichContent text={q.explanation} images={images} fontSize={15} />
          </View>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: colors.bar, borderTopWidth: 1, borderTopColor: colors.line }}>
        {!cleared && <Button label="Skip for now" variant="plain" onPress={onSkip} />}
        <View style={{ flex: 1 }}>
          <Button label={cleared ? (last ? 'Finish' : 'Next question') : 'Check answer'} onPress={check} />
        </View>
      </View>
    </>
  );
}
