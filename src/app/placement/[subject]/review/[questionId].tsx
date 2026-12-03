import { router, useLocalSearchParams } from 'expo-router';
import { Check, ChevronLeft, Eye, EyeOff, X } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarButton, BarIcon, QuestionStrip, TestBottomBar, TestTopBar } from '@/components/assessment/chrome';
import { Choice } from '@/components/assessment/Choice';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { MathText, onlyFormula } from '@/components/MathText';
import { QuestionCard } from '@/components/QuestionCard';
import { FixedTextScale, Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { formatGridInAnswer } from '@/lib/gradeAnswer';
import { useSession } from '@/lib/session-context';
import type { OptionLetter, PlacementSubject } from '@/lib/types';

const OPTION_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D'];

// One question of the finished Level Check, on the test's own paper: how it
// went, the question with the student's answer, and, once asked for, the
// right answer and why. The answer stays hidden until then, so the question
// can be tried again first.
export default function QuestionReviewScreen() {
  const colors = useColors();
  const { subject, questionId } = useLocalSearchParams<{ subject: PlacementSubject; questionId: string }>();
  const { state } = useSession();
  const [revealed, setRevealed] = useState(false);

  const id = Number(questionId);
  const index = state.questions.findIndex((q) => q.id === id);
  const question = state.questions[index];

  if (!question || !state.results) {
    return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
  }

  const chosen = state.answers[question.id];
  const answered = chosen != null && chosen !== '';
  const outcome = state.results.perQuestion[question.id];
  const total = state.questions.length;
  const isLast = index === total - 1;
  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/placement/[subject]/results', params: { subject } }));

  const goToIndex = (nextIndex: number) => {
    const nextQuestion = state.questions[nextIndex];
    if (!nextQuestion) return;
    setRevealed(false);
    router.replace({
      pathname: '/placement/[subject]/review/[questionId]',
      params: { subject, questionId: String(nextQuestion.id) },
    });
  };

  return (
    <FixedTextScale>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
          <View style={{ flex: 1 }}>
            <TestTopBar
              left={<BarIcon icon={ChevronLeft} label="Back to the result" onPress={back} />}
              center={
                <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
                  Review
                </Text>
              }
            />

            <ScrollView key={question.id} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }}>
              <QuestionStrip n={index + 1} total={total} marked={false} extra={<View style={{ paddingRight: 6 }}>{outcome === 'correct' ? <Chip label="Right" tone="good" icon={Check} /> : outcome === 'incorrect' ? <Chip label="Wrong" tone="bad" icon={X} /> : <Chip label="Left blank" />}</View>} />
              <QuestionCard question={question} />

              {question.options ? (
                <View style={{ gap: 10 }} accessibilityLabel="Answer choices">
                  {OPTION_LETTERS.map((letter) => (
                    <Choice
                      key={letter}
                      letter={letter}
                      content={<MathText text={question.options![letter]} className="text-ink" fontSize={onlyFormula(question.options![letter]) ? 19 : 16} />}
                      selected={chosen === letter}
                      locked
                      result={revealed ? (question.correct === letter ? 'right' : chosen === letter ? 'wrong' : undefined) : undefined}
                    />
                  ))}
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  <Text variant="micro" style={{ color: colors.ink3 }}>
                    Your answer
                  </Text>
                  <Text variant="title3" style={{ color: answered ? colors.ink : colors.ink3 }}>
                    {answered ? String(chosen) : 'Left blank'}
                  </Text>
                </View>
              )}

              <Button label={revealed ? 'Hide the answer' : 'Show the answer'} icon={revealed ? EyeOff : Eye} variant="secondary" onPress={() => setRevealed((value) => !value)} />

              {revealed && (
                <View accessibilityLiveRegion="polite" style={{ gap: 12 }}>
                  {!question.options && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.good, backgroundColor: colors.goodTint, padding: 14 }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.good }}>
                        <Icon as={Check} size={14} color={colors.paper} strokeWidth={3.2} />
                      </View>
                      <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
                        The answer is{' '}
                        <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                          {formatGridInAnswer(Number(question.correct))}
                        </Text>
                      </Text>
                    </View>
                  )}
                  <View style={{ borderRadius: 12, borderLeftWidth: 3, borderLeftColor: colors.info, backgroundColor: colors.paper2, padding: 14, gap: 6 }}>
                    <Text variant="micro" accessibilityRole="header" style={{ color: colors.info }}>
                      Why
                    </Text>
                    <MathText text={question.explanation} className="text-ink" fontSize={15} looseLineHeight />
                  </View>
                </View>
              )}
            </ScrollView>

            <TestBottomBar index={index} total={total} onBack={() => goToIndex(index - 1)} next={isLast ? <BarButton label="Done" primary onPress={back} /> : <BarButton label="Next" primary onPress={() => goToIndex(index + 1)} />} />
          </View>
        </SafeAreaView>
      </View>
    </FixedTextScale>
  );
}
