import AsyncStorage from '@react-native-async-storage/async-storage';
import { Check, Shuffle, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Choice } from '@/components/assessment/Choice';
import { Button } from '@/components/Button';
import { GridInInput } from '@/components/GridInInput';
import { Icon } from '@/components/Icon';
import { Mako } from '@/components/mascot/Mako';
import { RichContent } from '@/components/practice/RichContent';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { checkRemix, requestRemix, useTutorRefresh, type RemixLevel, type TutorRemix } from '@/lib/api/tutor';
import { formatDate, schoolDate } from '@/lib/schedule';

import { ReportAnswer } from './ReportAnswer';

// A remix (the API's spec 34.1; the web's tutor/Remix): a new question on the
// same skill, shown under the question it came from. The student sets how
// hard it is against the question, answers it, has it checked, and reads its
// key and explanation. Remixes other students had are free; Mako makes a
// student a new one within an allowance (remix_limit says when the next is).

const LETTERS = ['A', 'B', 'C', 'D'];
/** "Mako is remixing" stays at least this long, so a remix from the pool doesn't flash. */
const MIN_MS = 900;

export type RemixState = { status: 'idle' } | { status: 'making' } | { status: 'ready'; remix: TutorRemix } | { status: 'error'; error: unknown; at: number };
export type RemixControl = ReturnType<typeof useRemix>;

/** Asks for remixes of a question and checks them. */
export function useRemix(questionId: string, assessmentId?: string) {
  const [state, setState] = useState<RemixState>({ status: 'idle' });
  const [answer, setAnswer] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<unknown>(null);
  const turn = useRef(0); // the newest request wins; closing drops one that answers late
  const lastLevel = useRef<RemixLevel>('same'); // a retry asks for the same again
  const refresh = useTutorRefresh();

  const start = async (chosen?: RemixLevel) => {
    const level = chosen ?? lastLevel.current;
    lastLevel.current = level;
    const mine = ++turn.current;
    setState({ status: 'making' });
    setAnswer('');
    setCheckError(null);
    const started = Date.now();
    try {
      const remix = await requestRemix(questionId, assessmentId, level);
      const wait = MIN_MS - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (mine === turn.current) setState({ status: 'ready', remix });
    } catch (error) {
      if (mine === turn.current) setState({ status: 'error', error, at: Date.now() });
    }
  };

  const check = async () => {
    if (state.status !== 'ready' || state.remix.answered || !answer.trim() || checking) return;
    const mine = turn.current;
    setChecking(true);
    setCheckError(null);
    try {
      const remix = await checkRemix(state.remix.id, answer.trim());
      if (mine === turn.current) {
        setState({ status: 'ready', remix });
        if (remix.answered?.correct) haptics.success();
      }
      void refresh();
    } catch (e) {
      if (mine === turn.current) setCheckError(e);
    } finally {
      setChecking(false);
    }
  };

  const close = () => {
    turn.current++;
    setState({ status: 'idle' });
    setAnswer('');
    setCheckError(null);
  };

  const remix = state.status === 'ready' ? state.remix : null;
  return { state, remix, answer, setAnswer, start, check, checking, checkError, close };
}

/** Whether trying the same remix again may work (a bad remix, a model that didn't answer, the network). */
const retryable = (error: unknown) => !(error instanceof ApiError) || error.code === 'remix_failed' || error.code === 'tutor_unavailable' || error.status >= 500 || error.status === 0;

/** What a failed remix says. */
function errorText(error: unknown, at: number): string {
  if (error instanceof ApiError) {
    if (error.code === 'not_remixable') return 'This question has a figure, so Mako can’t remix it yet.';
    if (error.code === 'remix_failed') return 'Mako’s remix didn’t come out right this time. Try again.';
    if (error.code === 'tutor_unavailable') return 'Mako can’t make a remix right now. Try again in a little while.';
    if (error.code === 'tutor_busy') return 'Mako has had a very busy day. Try a remix again tomorrow.';
    if (error.code === 'tutor_off') return 'Remixes aren’t on while this is being taken.';
    if (error.code === 'remix_limit') return error.retryAfter ? `You’ve had your new remix for now. Mako can make you another on ${formatDate(schoolDate(at + error.retryAfter * 1000))}.` : 'You’ve had your new remix for now. Mako can make you another in a few days.';
  }
  return describeError(error);
}

const LEVELS: { level: RemixLevel; label: string }[] = [
  { level: 'easier', label: 'Slightly easier' },
  { level: 'same', label: 'Same' },
  { level: 'harder', label: 'Slightly harder' },
];
// The choice is this phone's: the next remix starts from it.
const LEVEL_KEY = '@makonbook/remix-level';
let remembered: RemixLevel = 'same';
void AsyncStorage.getItem(LEVEL_KEY)
  .catch(() => null)
  .then((v) => {
    if (v === 'easier' || v === 'same' || v === 'harder') remembered = v;
  });

/** Before a remix: how hard against the question (slightly easier, the same, slightly harder), then Generate. Shown in place, under the buttons. */
export function RemixPicker({ onGenerate, onClose }: { onGenerate: (level: RemixLevel) => void; onClose: () => void }) {
  const colors = useColors();
  const [level, setLevel] = useState<RemixLevel>(remembered);
  const [about, setAbout] = useState(false);
  return (
    <View style={{ gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="headline" style={{ color: colors.ink }}>
          Difficulty of the remix
        </Text>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
          <Icon as={X} size={17} color={colors.ink2} />
        </Pressable>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Difficulty of the remix" style={{ flexDirection: 'row', gap: 6 }}>
        {LEVELS.map((l) => {
          const on = l.level === level;
          return (
            <Pressable
              key={l.level}
              onPress={() => {
                haptics.selection();
                setLevel(l.level);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: 12, borderWidth: 1.5, borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.accentTint : 'transparent' }}>
              <Text variant="caption" weight="bold" style={{ color: on ? colors.accent : colors.ink2, textAlign: 'center' }}>
                {l.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Button
        label="Generate"
        icon={Shuffle}
        onPress={() => {
          remembered = level;
          AsyncStorage.setItem(LEVEL_KEY, level).catch(() => {});
          onGenerate(level);
        }}
      />
      <Pressable onPress={() => setAbout((v) => !v)} hitSlop={6} accessibilityRole="button" accessibilityState={{ expanded: about }} style={{ alignSelf: 'center', minHeight: 32, justifyContent: 'center' }}>
        <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
          What is remixing?
        </Text>
      </Pressable>
      {about && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          Mako writes a new question on the same skill, as hard as you choose, for you to try at once. Remixes other students have had are always there; a brand new one is made for you every few days.
        </Text>
      )}
    </View>
  );
}

/** A remix under a question: "Mako is remixing" while it is made, then the remix with Check, Another remix, Ask Mako and Close. */
export function RemixInline({ ctl, onAsk }: { ctl: RemixControl; onAsk: () => void }) {
  const colors = useColors();
  const [picking, setPicking] = useState(false);
  const s = ctl.state;
  if (s.status === 'idle') return null;
  if (s.status === 'error') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 14, backgroundColor: colors.accentTint }} accessibilityRole="alert">
        <View style={{ marginTop: 2 }}>
          <Icon as={Shuffle} size={17} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text variant="subhead" style={{ color: colors.ink }}>
            {errorText(s.error, s.at)}
          </Text>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            {retryable(s.error) && (
              <Pressable onPress={() => void ctl.start()} hitSlop={8} accessibilityRole="button">
                <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
                  Try again
                </Text>
              </Pressable>
            )}
            <Pressable onPress={ctl.close} hitSlop={8} accessibilityRole="button">
              <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
                Dismiss
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }
  const remix = ctl.remix;
  if (s.status === 'making' || !remix) {
    return (
      <View style={{ minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, backgroundColor: colors.accentTint }} accessibilityRole="progressbar" accessibilityLabel="Mako is remixing the question">
        <Mako size={56} emotion="thinking" still label="" />
        <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
          Mako is remixing the question…
        </Text>
      </View>
    );
  }
  const done = remix.answered;
  return (
    <View style={{ gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.paper }} accessibilityLabel="A remixed question">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ height: 24, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, borderRadius: 12, backgroundColor: colors.accentTint }}>
          <Icon as={Shuffle} size={12} strokeWidth={2.4} color={colors.accent} />
          <Text variant="caption" weight="bold" style={{ color: colors.accent }}>
            Remixed{remix.difficulty === 'easier' ? ', easier' : remix.difficulty === 'harder' ? ', harder' : ''}
          </Text>
        </View>
        <Text variant="caption" numberOfLines={1} style={{ flex: 1, color: colors.ink3 }}>
          {remix.domain}, {remix.skill}
        </Text>
        <Pressable onPress={ctl.close} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close the remix" style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
          <Icon as={X} size={17} color={colors.ink2} />
        </Pressable>
      </View>
      {!!remix.passage && <RichContent text={remix.passage} images={{}} fontSize={15} color={colors.ink2} />}
      <RichContent text={remix.stem} images={{}} />
      {remix.type === 'mcq' ? (
        <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Answer choices">
          {LETTERS.filter((l) => remix.choices[l] != null).map((l) => (
            <Choice
              key={l}
              letter={l}
              content={<RichContent text={remix.choices[l]!} images={{}} displayMath fontSize={15} />}
              selected={(done?.answer ?? ctl.answer).toUpperCase() === l}
              locked={!!done}
              result={done ? (l === done.correct_answer ? 'right' : l === done.answer.toUpperCase() && !done.correct ? 'wrong' : undefined) : undefined}
              onSelect={() => ctl.setAnswer(ctl.answer === l ? '' : l)}
            />
          ))}
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            YOUR ANSWER
          </Text>
          <GridInInput value={done?.answer ?? ctl.answer} onChange={(v) => !done && ctl.setAnswer(v)} />
        </View>
      )}
      {done && (
        <View style={{ gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: done.correct ? colors.good : colors.bad, backgroundColor: done.correct ? colors.goodTint : colors.badTint }} accessibilityLiveRegion="polite">
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: done.correct ? colors.good : colors.bad }}>
              <Icon as={done.correct ? Check : X} size={14} strokeWidth={3.2} color={colors.paper} />
            </View>
            <Text variant="headline" style={{ color: colors.ink }}>
              {done.correct ? 'Right' : 'Not quite'}
            </Text>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              The answer is {done.correct_answer}
            </Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text variant="micro" style={{ color: colors.ink3 }}>
              EXPLANATION
            </Text>
            <RichContent text={done.explanation} images={{}} fontSize={15} />
          </View>
        </View>
      )}
      {ctl.remix && <ReportAnswer key={ctl.remix.id} what="question" answer={{ remix_id: ctl.remix.id }} />}
      {ctl.checkError != null && (
        <Text variant="caption" style={{ color: colors.bad }}>
          {describeError(ctl.checkError)}
        </Text>
      )}
      {picking ? (
        <RemixPicker
          onClose={() => setPicking(false)}
          onGenerate={(level) => {
            setPicking(false);
            void ctl.start(level);
          }}
        />
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Ask Mako" variant="secondary" onPress={onAsk} style={{ flex: 1 }} />
          {done ? <Button label="Another remix" icon={Shuffle} onPress={() => setPicking(true)} style={{ flex: 1 }} /> : <Button label="Check" icon={Check} onPress={() => void ctl.check()} disabled={!ctl.answer.trim()} loading={ctl.checking} style={{ flex: 1 }} />}
        </View>
      )}
    </View>
  );
}
