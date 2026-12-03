import { router } from 'expo-router';
import { ArrowLeft, BookOpenText, Calculator, Check as CheckIcon, CircleCheck, CircleX, Play, Timer, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { MathText, onlyFormula } from '@/components/MathText';
import { MakoSays } from '@/components/onboarding/MakoSays';
import { Panel, Question as Heading, Tile } from '@/components/onboarding/Questions';
import { ProgressBar } from '@/components/Progress';
import { Tappable } from '@/components/Tappable';
import { FixedTextScale, Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useFastNow } from '@/lib/clock';
import { formatGridInAnswer } from '@/lib/gradeAnswer';
import { CHECK_MINUTES, dialFor, isRight, key, pick, questionOf, resultOf, type Check, type Dial } from '@/lib/start/check';
import { derive } from '@/lib/start/draft';
import { useStart } from '@/lib/start/store';
import type { OptionLetter } from '@/lib/types';

// The quick check, after the questions and before the account: ten questions
// from the Level Check's banks, English and Math in turn, five minutes for all
// of them. Each answer is marked at once, with the reason. It can be skipped.

const DIALS: [Dial, string, string][] = [
  ['easy', 'Take it easy', 'Start with the basics'],
  ['middle', 'Middle of the road', 'A bit of everything'],
  ['hard', 'Bring it on', 'Mostly the hard ones'],
];
const RIGHT = ['Exactly right', 'That’s the one', 'Clean', 'Nicely done', 'Yes'];
const WRONG = ['Not this time', 'So close', 'Almost', 'This one bites'];
const LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D'];

export default function StartCheck() {
  const { state, patch } = useStart();
  const now = useFastNow();
  const check = state.check;
  const left = check ? check.startedAt + CHECK_MINUTES * 60_000 - now : 0;

  if (!check) return <Setup />;
  if (check.done || left <= 0) return <Result check={check} />;
  return <Run check={check} left={left} save={(c) => patch({ check: c })} />;
}

function Frame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8 }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' }}>{children}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>{footer}</View>
    </View>
  );
}

function Setup() {
  const colors = useColors();
  const { state, patch } = useStart();
  const { currentTotal } = derive(state.draft);
  const said = state.draft.current.kind === 'none' ? null : currentTotal;
  const [dial, setDial] = useState<Dial>(dialFor(said));
  return (
    <Frame
      footer={
        <>
          <Button label="Back" variant="plain" icon={ArrowLeft} onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <Button label="Skip the check" variant="secondary" onPress={() => router.push('/start/account')} />
          </View>
        </>
      }>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 16 }}>
        <Heading title="Where do we start you?" />
        <MakoSays emotion="thinking" line={said != null ? `You said ${said}, so I set the dial to match. Move it if you like: I won’t take it personally.` : 'Ten quick questions and I’ll know where your road should begin.'} />
        <View style={{ flexDirection: 'row', borderRadius: 14, backgroundColor: colors.surface2, paddingVertical: 12 }}>
          {[
            ['10', 'questions'],
            [String(CHECK_MINUTES), 'minutes'],
            ['2', 'subjects'],
          ].map(([value, label]) => (
            <View key={label} style={{ flex: 1, alignItems: 'center' }}>
              <Text variant="title3" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {value}
              </Text>
              <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                {label}
              </Text>
            </View>
          ))}
        </View>
        <Text variant="micro" style={{ color: colors.ink3 }}>
          Start me at
        </Text>
        <View style={{ gap: 10, marginTop: -8 }}>
          {DIALS.map(([d, title, sub]) => (
            <Tile key={d} on={dial === d} label={`${title}. ${sub}`} onPress={() => setDial(d)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text variant="headline" style={{ color: colors.ink }}>
                    {title}
                  </Text>
                  <Text variant="footnote" style={{ color: colors.ink2 }}>
                    {sub}
                  </Text>
                </View>
                {dial === d && <Icon as={CheckIcon} size={20} color={colors.accent} strokeWidth={2.6} />}
              </View>
            </Tile>
          ))}
        </View>
        <Button label="Start the check" icon={Play} onPress={() => patch({ check: { dial, items: pick(dial), answers: {}, startedAt: Date.now(), done: false } })} />
      </ScrollView>
    </Frame>
  );
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function Run({ check, left, save }: { check: Check; left: number; save: (c: Check) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Coming back in the middle: the first question without an answer.
  const [at, setAt] = useState(() => Math.max(0, check.items.findIndex((i) => check.answers[key(i)] == null)));
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const item = check.items[at]!;
  const q = questionOf(item);
  const given = check.answers[key(item)];
  const marked = given != null;
  const right = marked && isRight(item, given);
  const last = at === check.items.length - 1;

  function mark(value: string) {
    if (marked || !value.trim()) return;
    if (isRight(item, value)) haptics.success();
    else haptics.error();
    save({ ...check, answers: { ...check.answers, [key(item)]: value.trim() } });
  }
  function onward() {
    setTyped('');
    setPicked(null);
    if (last) save({ ...check, done: true });
    else setAt(at + 1);
  }
  if (!q) return null;
  const math = item.subject === 'math';
  const answer = q.options ? `${q.correct}` : formatGridInAnswer(Number(q.correct));

  return (
    <FixedTextScale>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 }}>
          <View style={{ flex: 1 }}>
            <ProgressBar value={(at + (marked ? 1 : 0)) / check.items.length} height={8} accessibilityLabel={`Question ${at + 1} of ${check.items.length}`} />
          </View>
          <Text variant="footnote" weight="bold" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {at + 1}/{check.items.length}
          </Text>
          <View accessible accessibilityLabel={`${clock(left)} left`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon as={Timer} size={16} color={left < 30_000 ? colors.bad : colors.ink2} />
            <Text variant="footnote" weight="bold" style={{ color: left < 30_000 ? colors.bad : colors.ink2, fontVariant: ['tabular-nums'], minWidth: 34 }}>
              {clock(left)}
            </Text>
          </View>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon as={math ? Calculator : BookOpenText} size={16} color={math ? colors.math : colors.english} />
            <Text variant="micro" style={{ color: colors.ink2 }}>
              {math ? 'Math' : 'English'} · {q.options ? 'choose one' : 'type the answer'}
            </Text>
          </View>
          {/* The banks' questions speak of "the expression above": what is asked about comes first. */}
          {!!q.content.text && (
            <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 }}>
              <MathText text={q.content.text} className="text-ink" fontSize={onlyFormula(q.content.text) ? 21 : 16} looseLineHeight />
            </View>
          )}
          <MakoSays emotion={marked ? (right ? 'celebrate' : 'worried') : 'thinking'} size={64}>
            <MathText text={q.question} className="text-ink" fontSize={15} weight="bold" />
          </MakoSays>

          {q.options ? (
            <View style={{ gap: 10 }} accessibilityRole="radiogroup">
              {LETTERS.map((letter) => {
                const mine = (marked ? given : picked) === letter;
                const correct = marked && q.correct === letter;
                const wrong = marked && mine && !correct;
                const edge = correct ? colors.good : wrong ? colors.bad : mine ? colors.accent : colors.line;
                return (
                  <Tappable
                    key={letter}
                    onPress={() => {
                      if (marked) return;
                      setPicked(letter);
                      mark(letter);
                    }}
                    radius={16}
                    surfaceStyle={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: correct || wrong || mine ? 2 : 1, borderColor: edge, backgroundColor: correct ? colors.goodTint : wrong ? colors.badTint : colors.surface, opacity: marked && !correct && !wrong ? 0.55 : 1 }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: mine, disabled: marked }}
                    accessibilityLabel={`${letter}${correct ? ', the right answer' : wrong ? ', your answer, wrong' : ''}`}>
                    <View style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: correct ? colors.good : wrong ? colors.bad : colors.surface2 }}>
                      <Text variant="footnote" weight="bold" style={{ color: correct || wrong ? '#ffffff' : colors.ink2 }}>
                        {letter}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <MathText text={q.options![letter]} className="text-ink" fontSize={onlyFormula(q.options![letter]) ? 19 : 16} />
                    </View>
                    {correct && <Icon as={CircleCheck} size={20} color={colors.good} />}
                    {wrong && <Icon as={CircleX} size={20} color={colors.bad} />}
                  </Tappable>
                );
              })}
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <TextField label="Your answer" value={marked ? given : typed} onChangeText={setTyped} keyboardType="numbers-and-punctuation" autoCorrect={false} editable={!marked} returnKeyType="done" onSubmitEditing={() => mark(typed)} on="bg" />
              {!marked && <Button label="Check" onPress={() => mark(typed)} disabled={!typed.trim()} />}
            </View>
          )}
        </ScrollView>

        {marked && (
          // The verdict, under the question: what was right, and why.
          <View accessibilityLiveRegion="polite" style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 12, gap: 8 }}>
            <View style={{ width: '100%', maxWidth: 608, alignSelf: 'center', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon as={right ? CircleCheck : X} size={22} color={right ? colors.good : colors.bad} strokeWidth={2.4} />
                <Text variant="headline" style={{ color: right ? colors.good : colors.bad }}>
                  {right ? RIGHT[at % RIGHT.length] : WRONG[at % WRONG.length]}
                </Text>
              </View>
              {!right && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text variant="callout" weight="bold" style={{ color: colors.ink }}>
                    The answer is
                  </Text>
                  <MathText text={q.options ? `${answer}: ${q.options[q.correct as OptionLetter]}` : answer} className="text-ink" fontSize={15} weight="bold" />
                </View>
              )}
              <ScrollView style={{ maxHeight: 132 }}>
                <MathText text={q.explanation} className="text-ink-2" fontSize={14} looseLineHeight />
              </ScrollView>
              <Button label={last ? 'See my result' : 'Continue'} onPress={onward} />
            </View>
          </View>
        )}
      </View>
    </FixedTextScale>
  );
}

function Result({ check }: { check: Check }) {
  const colors = useColors();
  const { patch } = useStart();
  const r = resultOf(check);
  const { math, english } = r.subjects;
  const share = r.total ? r.right / r.total : 0;
  const title = share >= 0.9 ? 'Top marks' : share >= 0.7 ? 'A strong start' : share >= 0.4 ? 'Good to know' : 'Now we know where to begin';
  const order = ['Foundation', 'Pre-SAT', 'Advanced'];
  const gap = order.indexOf(english.level) - order.indexOf(math.level);
  const line =
    share >= 0.9
      ? 'I checked twice. You really did that in five minutes.'
      : gap > 0
        ? 'Your English carried this one. Math gets a little more of your road.'
        : gap < 0
          ? 'Your Math carried this one. English gets a little more of your road.'
          : 'Even on both sides. I can work with that.';
  return (
    <Frame
      footer={
        <>
          {/* Another go: a new ten. */}
          <Button label="Try again" variant="plain" onPress={() => patch({ check: null })} />
          <View style={{ flex: 1 }}>
            <Button
              label="Create my account"
              onPress={() => {
                // Out of time counts as finished: the result stands.
                if (!check.done) patch({ check: { ...check, done: true } });
                router.push('/start/account');
              }}
            />
          </View>
        </>
      }>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 16 }}>
        <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title, textAlign: 'center', paddingTop: 24 }}>
          {title}
        </Text>
        <MakoSays emotion={share >= 0.7 ? 'celebrate' : 'happy'} size={92} line={line} />
        <Panel>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingTop: 8 }}>
            <Text variant="title2" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
              {r.right} of {r.total} right
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
              {Math.round(share * 100)} %
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 4, paddingVertical: 10 }}>
            {check.items.map((i) => (
              <View key={key(i)} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: isRight(i, check.answers[key(i)]) ? colors.good : check.answers[key(i)] != null ? colors.bad : colors.track }} />
            ))}
          </View>
          {(
            [
              ['English', BookOpenText, english, colors.english, colors.englishTint],
              ['Math', Calculator, math, colors.math, colors.mathTint],
            ] as const
          ).map(([name, icon, s, fg, bg]) => (
            <View key={name} accessible accessibilityLabel={`${name}: ${s.level}, ${s.right} of ${s.total} right`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.lineSoft }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
                <Icon as={icon} size={18} color={fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="callout" weight="bold" style={{ color: colors.ink }}>
                  {name}
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {s.right} of {s.total} right
                </Text>
              </View>
              <Text variant="callout" weight="bold" style={{ color: fg }}>
                {s.level}
              </Text>
            </View>
          ))}
        </Panel>
        <Text variant="footnote" style={{ color: colors.ink2, textAlign: 'center' }}>
          A first guess from ten questions. At the school, the full Level Check decides your class.
        </Text>
      </ScrollView>
    </Frame>
  );
}
