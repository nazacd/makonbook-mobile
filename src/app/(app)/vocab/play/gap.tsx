import * as Crypto from 'expo-crypto';
import { Check, Flame, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { GameFrame, GameGate, GameResult, SpeakButton, useShake, type GameWords } from '@/components/vocab/Game';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { useRecordGame } from '@/lib/api/vocabSocial';
import { usePerson } from '@/lib/practice/hooks';
import { distractors, GAMES, gapOf, pickRound, saveResult, shuffle } from '@/lib/vocab/games';
import type { VocabWord } from '@/lib/vocab/types';

const QUESTIONS = 10;

type Question = { word: VocabWord; before: string; after: string; shown: string; options: VocabWord[] };

const hasGap = (w: VocabWord) => gapOf(w) != null;

// Fill the gap: the word's example sentence with the word taken out, and
// four words to choose from. After each answer the sentence is completed and
// the meaning shown.
export default function FillGapScreen() {
  const [round, setRound] = useState(0);
  return (
    <GameGate title={GAMES.gap.title} fits={hasGap}>
      {(words) => <Round key={round} from={words} onAgain={() => setRound((n) => n + 1)} />}
    </GameGate>
  );
}

function Round({ from, onAgain }: { from: GameWords; onAgain: () => void }) {
  const colors = useColors();
  const person = usePerson();
  const record = useRecordGame();
  const [startedAt] = useState(() => Date.now());
  const [questions] = useState<Question[]>(() =>
    pickRound(from, QUESTIONS, hasGap).map((word) => {
      // Wrong choices come from the person's own lists when there are enough, so they are words worth knowing too.
      const own = [...from.met, ...from.unmet];
      const others = distractors(word, own.length >= 8 ? own : from.all);
      return { word, ...gapOf(word)!, options: shuffle([word, ...others]) };
    }),
  );
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const [run, setRun] = useState(0);
  const [bestRun, setBestRun] = useState(0);
  const [missed, setMissed] = useState<VocabWord[]>([]);
  const [result, setResult] = useState<{ newBest: boolean } | null>(null);

  const q = questions[at]!;

  const choose = (id: string) => {
    if (chosen) return;
    setChosen(id);
    if (id === q.word.id) {
      setRight(right + 1);
      setRun(run + 1);
      setBestRun(Math.max(bestRun, run + 1));
    } else {
      haptics.error();
      setRun(0);
      setMissed((m) => [...m, q.word]);
    }
  };
  const next = async (when: number) => {
    if (!chosen) return;
    if (at + 1 < questions.length) {
      setAt(at + 1);
      setChosen(null);
      return;
    }
    void record({ id: Crypto.randomUUID(), game: 'gap', score: right, total: questions.length, mistakes: questions.length - right, duration_ms: when - startedAt, missed: missed.map((w) => w.id), played_at: new Date(when).toISOString() });
    const newBest = await saveResult(person, 'gap', right);
    haptics.success();
    setResult({ newBest });
  };

  if (result) {
    return (
      <GameFrame title={GAMES.gap.title}>
        <GameResult
          headline={right === questions.length ? 'Not one gap left' : right >= questions.length * 0.7 ? 'Good reading' : 'Round done'}
          detail="Seeing a word in a sentence is how the SAT asks for it."
          stats={[
            { value: `${right}/${questions.length}`, label: 'right' },
            { value: String(bestRun), label: 'in a row' },
          ]}
          newBest={result.newBest}
          missed={missed.map((w) => ({ word: w }))}
          onAgain={onAgain}
        />
      </GameFrame>
    );
  }

  const answered = chosen != null;
  const correct = chosen === q.word.id;

  return (
    <GameFrame
      title={GAMES.gap.title}
      step={at}
      total={questions.length}
      right={
        run >= 2 ? (
          <View accessible accessibilityLabel={`${run} in a row`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, backgroundColor: colors.watchTint, paddingHorizontal: 10, height: 28 }}>
            <Icon as={Flame} size={14} color={colors.watch} />
            <Text variant="subhead" weight="bold" style={{ color: colors.watch, fontVariant: ['tabular-nums'] }}>
              {run}
            </Text>
          </View>
        ) : undefined
      }>
      <ScrollView key={q.word.id} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
        <View style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 20 }}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            Which word fits?
          </Text>
          <Text accessibilityLabel={answered ? `${q.before}${q.shown}${q.after}` : `${q.before} blank ${q.after}`} style={{ fontFamily: fonts.medium, fontSize: 20, lineHeight: 31, color: colors.ink, marginTop: 10 }}>
            {q.before}
            {answered ? (
              <Text style={{ fontFamily: fonts.bold, fontSize: 20, lineHeight: 31, color: correct ? colors.good : colors.watch, backgroundColor: correct ? colors.goodTint : colors.watchTint }}>{q.shown}</Text>
            ) : (
              // The gap: a run of low lines in the brand's colour, as long whatever the word.
              <Text style={{ fontFamily: fonts.bold, fontSize: 20, lineHeight: 31, color: colors.accent }}>________</Text>
            )}
            {q.after}
          </Text>
        </View>

        <View style={{ gap: 10, marginTop: 14 }} accessibilityRole="radiogroup">
          {q.options.map((o) => (
            <Option key={o.id} word={o.word} state={!answered ? 'open' : o.id === q.word.id ? 'answer' : o.id === chosen ? 'wrong' : 'other'} onPress={() => choose(o.id)} />
          ))}
        </View>

        {answered && (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, borderRadius: 16, backgroundColor: colors.surface2, padding: 14 }}>
            <View style={{ flex: 1 }}>
              <Text variant="body">
                <Text variant="body" weight="bold" style={{ color: colors.ink }}>
                  {q.word.word}
                </Text>
                {q.word.part_of_speech && (
                  <Text variant="footnote" style={{ color: colors.ink3, fontStyle: 'italic' }}>
                    {'  '}
                    {q.word.part_of_speech}
                  </Text>
                )}
              </Text>
              <Text variant="subhead" style={{ color: colors.ink2 }}>
                {q.word.definition}
              </Text>
            </View>
            <SpeakButton word={q.word.word} />
          </View>
        )}
      </ScrollView>
      <View style={{ paddingTop: 8 }}>
        <Button label={at + 1 < questions.length ? 'Next' : 'See the result'} onPress={() => void next(Date.now())} disabled={!answered} />
      </View>
    </GameFrame>
  );
}

/** One of the four words to choose from; after the answer the right one is green and a wrong pick red. */
function Option({ word, state, onPress }: { word: string; state: 'open' | 'answer' | 'wrong' | 'other'; onPress: () => void }) {
  const colors = useColors();
  const shake = useShake(state === 'wrong');
  const border = state === 'answer' ? colors.good : state === 'wrong' ? colors.bad : colors.line;
  const fill = state === 'answer' ? colors.goodTint : state === 'wrong' ? colors.badTint : colors.surface;
  const ink = state === 'answer' ? colors.good : state === 'wrong' ? colors.bad : state === 'other' ? colors.ink3 : colors.ink;
  return (
    <Animated.View style={shake}>
      <Pressable
        onPress={onPress}
        disabled={state !== 'open'}
        accessibilityRole="radio"
        accessibilityLabel={`${word}${state === 'answer' ? ', the answer' : state === 'wrong' ? ', your choice, wrong' : ''}`}
        style={({ pressed }) => ({ height: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: state === 'answer' || state === 'wrong' ? 2 : 1, borderColor: border, backgroundColor: pressed ? colors.surface2 : fill, paddingHorizontal: 14 })}>
        <Text variant="headline" numberOfLines={1} style={{ color: ink, flex: 1, fontSize: 17 }}>
          {word}
        </Text>
        {state === 'answer' ? <Icon as={Check} size={20} strokeWidth={2.5} color={colors.good} /> : state === 'wrong' ? <Icon as={X} size={20} strokeWidth={2.5} color={colors.bad} /> : null}
      </Pressable>
    </Animated.View>
  );
}
