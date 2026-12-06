import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, BackHandler, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calculator, Check, House } from 'lucide-react-native';

import { BarButton, BarIcon, QuestionListSheet, QuestionStrip, TestBottomBar, TestClock, TestTopBar } from '@/components/assessment/chrome';
import { Choice } from '@/components/assessment/Choice';
import type { NavItem } from '@/components/assessment/QuestionGrid';
import { Button } from '@/components/Button';
import { CalculatorWidget } from '@/components/CalculatorWidget';
import { GridInInput } from '@/components/GridInInput';
import { MathText, onlyFormula } from '@/components/MathText';
import { QuestionCard } from '@/components/QuestionCard';
import { FixedTextScale, Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { confirm } from '@/lib/confirm';
import { useLeavePlacement } from '@/lib/navigation';
import { useSession } from '@/lib/session-context';
import { useRemainingTime } from '@/lib/timer';
import type { OptionLetter, PlacementSubject } from '@/lib/types';

const OPTION_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D'];

/** How often elapsed time is saved while the test is on screen. */
const PERSIST_INTERVAL_MS = 5000;

// The Level Check being taken: one question at a time on the test screens'
// paper, framed like every other test (components/assessment/chrome). The
// session, the clock and the scoring are the placement test's own, unchanged.
export default function TestRunnerScreen() {
  const colors = useColors();
  const { subject } = useLocalSearchParams<{ subject: PlacementSubject }>();
  const { state, setAnswer, toggleMark, toggleEliminated, goto, submitTest, shiftStart, persistNow } = useSession();
  const isFocused = useIsFocused();

  const [showList, setShowList] = useState(false);
  // The cross-out tool: while on, every choice has a button that strikes it out.
  const [crossOut, setCrossOut] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const pausedAtRef = useRef<number | null>(null);
  const submittingRef = useRef(false);
  const persistNowRef = useRef(persistNow);
  useLayoutEffect(() => {
    persistNowRef.current = persistNow;
  });

  const total = state.questions.length;
  const question = state.questions[state.currentIndex];
  const isLast = state.currentIndex === total - 1;

  useEffect(() => {
    if (state.status === 'not-started') {
      router.replace({ pathname: '/placement/[subject]/instructions', params: { subject } });
    } else if (state.status === 'submitted') {
      router.replace({ pathname: '/placement/[subject]/results', params: { subject } });
    }
  }, [state.status, subject]);

  // Pause the countdown while this screen is not the focused route (e.g. the
  // student navigated back to Home) by shifting startTimestamp forward on
  // return; OS-level backgrounding does not blur/refocus the route, so it's
  // unaffected and keeps counting down per the proctored-session spec.
  //
  // This only covers same-instance blur/refocus (e.g. this exact screen gets
  // covered and uncovered). Leaving via Home and coming back in through
  // Instructions mounts a brand new screen/session instance instead, which
  // has no pausedAtRef to shift — that path is made pause-safe separately by
  // persisting elapsed (not absolute) time, flushed immediately below on
  // blur so no in-progress time is missed between periodic saves.
  useFocusEffect(
    useCallback(() => {
      if (pausedAtRef.current != null) {
        shiftStart(Date.now() - pausedAtRef.current);
        pausedAtRef.current = null;
      }
      return () => {
        if (state.status === 'in-progress') {
          pausedAtRef.current = Date.now();
          persistNowRef.current();
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.status])
  );

  // Save elapsed time every few seconds, and immediately when the app leaves
  // the foreground, so closing or killing the app stops the timer at (at most
  // a few seconds before) that moment — not at the last answer change.
  useEffect(() => {
    if (!isFocused || state.status !== 'in-progress') return;
    const id = setInterval(() => persistNowRef.current(), PERSIST_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') persistNowRef.current();
    });
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, [isFocused, state.status]);

  const submit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    await submitTest();
    router.replace({ pathname: '/placement/[subject]/results', params: { subject } });
  };

  const handleSubmit = () => {
    setSubmitting(true);
    submit();
  };

  // Auto-submit when time runs out (the clock itself is <Countdown>, below).
  const onExpire = () => {
    if (state.status === 'in-progress') submit();
  };

  // Home, or back to the first run's offer when it was taken from there.
  const { leave } = useLeavePlacement();
  const handleExit = () => {
    confirm({
      title: 'Leave the test?',
      message: 'Your answers are saved and the clock stops until you come back.',
      confirm: 'Leave',
      cancel: 'Stay',
      destructive: true,
      onConfirm: leave,
    });
  };

  // Android's Back asks the same question as the Leave button, instead of
  // dropping out of a timed test without a word.
  const exitRef = useRef(handleExit);
  useLayoutEffect(() => {
    exitRef.current = handleExit;
  });
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        exitRef.current();
        return true;
      });
      return () => back.remove();
    }, [])
  );

  if (state.status !== 'in-progress' || !question) {
    return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
  }

  const answerValue = state.answers[question.id];
  const marked = state.marked.includes(question.id);
  const eliminatedLetters = state.eliminated[question.id] ?? [];

  const answeredCount = state.questions.filter((q) => state.answers[q.id] != null && state.answers[q.id] !== '').length;
  const markedCount = state.marked.length;

  const blank = total - answeredCount;
  const items: NavItem[] = state.questions.map((q, index) => ({ n: index + 1, state: state.answers[q.id] != null && state.answers[q.id] !== '' ? 'answered' : 'blank', marked: state.marked.includes(q.id) }));
  const closeList = () => setShowList(false);
  const askSubmit = () =>
    confirm({
      title: 'Submit the test?',
      message: `${blank === 0 ? 'Every question is answered.' : blank === 1 ? 'One question is blank.' : `${blank} questions are blank.`} Answers can’t be changed afterwards.`,
      confirm: 'Submit',
      cancel: 'Keep working',
      onConfirm: handleSubmit,
    });

  // Laid out for fixed sizes, like the paper test: ignores the phone's font size.
  return (
    <FixedTextScale>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
          <View style={{ flex: 1 }}>
            <TestTopBar
              left={<BarIcon icon={House} label="Leave the test: it is saved, and the clock pauses" onPress={handleExit} />}
              center={<Countdown start={state.startTimestamp} running={isFocused} onExpire={onExpire} />}
              right={subject === 'math' && <BarIcon icon={Calculator} label="Calculator" selected={showCalculator} onPress={() => setShowCalculator((prev) => !prev)} />}
            />

            <ScrollView key={question.id} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              <QuestionStrip n={state.currentIndex + 1} total={total} marked={marked} onMark={() => toggleMark(question.id)} crossOut={question.options ? crossOut : undefined} onCrossOut={() => setCrossOut((v) => !v)} />
              <QuestionCard question={question} />

              {question.options ? (
                <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Answer choices">
                  {OPTION_LETTERS.map((letter) => (
                    <Choice
                      key={letter}
                      letter={letter}
                      content={<MathText text={question.options![letter]} className="text-ink" fontSize={onlyFormula(question.options![letter]) ? 19 : 16} />}
                      selected={answerValue === letter}
                      eliminated={eliminatedLetters.includes(letter)}
                      crossOut={crossOut}
                      onSelect={() => setAnswer(question.id, letter)}
                      onToggleEliminate={() => toggleEliminated(question.id, letter)}
                    />
                  ))}
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  <Text variant="micro" style={{ color: colors.ink3 }}>
                    Your answer
                  </Text>
                  <GridInInput value={answerValue == null ? '' : String(answerValue)} onChange={(value) => setAnswer(question.id, value)} />
                </View>
              )}
            </ScrollView>

            <TestBottomBar
              index={state.currentIndex}
              total={total}
              answered={answeredCount}
              onBack={() => goto(state.currentIndex - 1)}
              onList={() => setShowList(true)}
              next={isLast ? <BarButton label="Review" primary onPress={() => setShowList(true)} /> : <BarButton label="Next" primary onPress={() => goto(state.currentIndex + 1)} />}
            />
          </View>
        </SafeAreaView>

        {/* Every question, and the way to hand the test in. */}
        <QuestionListSheet
          visible={showList}
          title={`${subject === 'math' ? 'Math' : 'English'} Level Check`}
          subtitle={`${answeredCount}/${total} answered${markedCount ? ` · ${markedCount} for review` : ''}`}
          items={items}
          current={state.currentIndex + 1}
          onGo={(n) => {
            goto(n - 1);
            closeList();
          }}
          onClose={closeList}
          footer={<Button label={submitting ? 'Submitting…' : 'Submit the test'} icon={Check} onPress={askSubmit} loading={submitting} />}
        />

        <CalculatorWidget visible={showCalculator} onClose={() => setShowCalculator(false)} />
      </View>
    </FixedTextScale>
  );
}

// The countdown on its own: it ticks every second, and only it is drawn again
// with each tick, not the question under it and the answer being typed there.
function Countdown({ start, running, onExpire }: { start: number | null; /** Only while the test is the screen in front. */ running: boolean; onExpire: () => void }) {
  const { remainingMs, isExpired } = useRemainingTime(start, running);
  const expire = useRef(onExpire);
  useLayoutEffect(() => {
    expire.current = onExpire;
  });
  useEffect(() => {
    if (running && isExpired) expire.current();
  }, [running, isExpired]);
  return <TestClock remainingMs={remainingMs} />;
}
