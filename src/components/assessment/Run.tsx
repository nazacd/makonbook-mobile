import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Calculator as CalculatorIcon, Check, ChevronLeft, Pause, Play, Star, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CalculatorWidget } from '@/components/CalculatorWidget';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { RichContent } from '@/components/practice/RichContent';
import { FixedTextScale, Text } from '@/components/Text';
import { MakoRow } from '@/components/tutor/MakoRow';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { checkQuestion, PRACTICE_STATS_KEY, useSavedQuestions, useSaveQuestion, type Checked } from '@/lib/api/practiceSets';
import { assessmentKey, useSubmitAssessment, type Assessment } from '@/lib/api/roadmaps';
import { createKeeper } from '@/lib/assessment/keeper';
import { useMarks } from '@/lib/assessment/marks';
import { dueShort } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';
import { partsOfOwn } from '@/lib/sets/types';
import { confirm } from '@/lib/confirm';
import { usePerson } from '@/lib/practice/hooks';
import type { PackageImage } from '@/lib/practice/types';

import { BarButton, BarIcon, QuestionListSheet, QuestionStrip, TestBottomBar, TestTopBar } from './chrome';
import { Choice } from './Choice';
import { RunClock } from './RunClock';
import { TypedAnswer } from './TypedAnswer';

// An open set, full screen: a level check, a homework set, a practice set
// from the question bank or a competition attempt (the web's AssessmentRun).
// One question at a time on the test screens' paper: the top bar has Back,
// the clock (time left, or time spent with a pause) and the calculator for
// Math; the question sits under a strip with its number, Mark for Review and
// the cross-out tool; the bottom bar has Back, the question list and the next
// step. Answers are saved to the server as you go and graded there on submit.
// Not on the phone: highlights and notes, the directions and the reference
// sheet.

const LETTERS = ['A', 'B', 'C', 'D'];
const KIND_LABEL = { level_check: 'Level check', practice: 'Practice', competition: 'Competition', homework: 'Homework' } as const;
const MATH_DOMAINS = ['Algebra', 'Advanced Math', 'Problem-Solving and Data Analysis', 'Geometry and Trigonometry'];

/** The API's image links in the shape RichContent takes. */
export function useImages(a: Assessment) {
  return useMemo(() => {
    const images: Record<string, PackageImage> = {};
    const links: Record<string, string> = {};
    for (const [key, img] of Object.entries(a.images)) {
      images[key] = { file: key, bytes: 0, width: img.width, height: img.height };
      links[key] = img.url;
    }
    return { images, links };
  }, [a.images]);
}

export function Run({ a, skew }: { a: Assessment; /** How far this phone's clock is from the server's. */ skew: number }) {
  const colors = useColors();
  const submit = useSubmitAssessment(a.id);
  const { images, links } = useImages(a);
  const person = usePerson();
  const queryClient = useQueryClient();
  const now = useNow();
  const [answers, setAnswers] = useState<Record<string, string | null>>(a.answers);
  const [i, setI] = useState(() => Math.max(0, a.questions.findIndex((q) => a.answers[q.id] == null)));
  const { marks, setMarks, forget } = useMarks(person, a.id);
  const [showNav, setShowNav] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [crossOut, setCrossOut] = useState(false);
  const [paused, setPaused] = useState(false);
  const [keeper] = useState(() => createKeeper(a.id, a.times));
  const q = a.questions[i]!;
  const own = partsOfOwn(q);
  const total = a.questions.length;
  const answered = a.questions.filter((x) => answers[x.id] != null && answers[x.id] !== '').length;
  const math = a.subject === 'mixed' ? MATH_DOMAINS.includes(q.domain) : a.subject === 'math';

  // At one's own pace: each question is checked as it is answered, once.
  const ownPace = a.practice?.mode === 'own_pace';
  // What the assessment says was checked, with what was checked here since.
  const [localChecks, setChecks] = useState<Record<string, Checked>>({});
  const checks: Record<string, Checked> = { ...localChecks };
  for (const x of a.questions) {
    if (a.checked?.[x.id] != null && !checks[x.id]) checks[x.id] = { correct: a.checked[x.id]!, answer: a.answers[x.id] ?? '', correct_answer: x.correct ?? null, accepted: x.accepted ?? [], explanation: x.explanation ?? '' };
  }
  const review = checks[q.id];
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<unknown>(null);

  // A timed practice set: the clock runs from when it was made, a question's time each.
  const secs = a.practice?.seconds_per_question ?? 0;
  // A competition: the server's deadline, on this phone's clock.
  const deadline = a.competition ? Date.parse(a.competition.deadline) - skew : secs > 0 ? Date.parse(a.created_at) + secs * total * 1000 : null;

  // The question on screen is the one whose seconds are counted.
  useEffect(() => {
    keeper.show(q.id);
  }, [keeper, q.id]);
  // In the background nothing is counted, and what waits is sent; the same when the screen is left.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      keeper.tally();
      if (state !== 'active') keeper.flush();
    });
    return () => {
      sub.remove();
      keeper.leave();
    };
  }, [keeper]);

  const pause = (on: boolean) => {
    keeper.pause(on);
    setPaused(on);
    if (on) setShowNav(false);
  };

  const answer = (value: string | null) => {
    if (review) return;
    setAnswers((x) => ({ ...x, [q.id]: value }));
    keeper.answer(q.id, value);
  };

  const check = () => {
    const given = answers[q.id];
    if (!given || review || checking) return;
    keeper.tally();
    setChecking(true);
    setCheckError(null);
    checkQuestion(a.id, q.id, given, keeper.spentOn(q.id))
      .then((c) => {
        if (c.correct) haptics.success();
        else haptics.error();
        setChecks((x) => ({ ...x, [q.id]: c }));
        // The cached assessment learns it too, so leaving and coming back shows it checked.
        queryClient.setQueryData<Assessment>(assessmentKey(a.id), (old) =>
          old
            ? {
                ...old,
                checked: { ...(old.checked ?? {}), [q.id]: c.correct },
                answers: { ...old.answers, [q.id]: given },
                questions: old.questions.map((x) => (x.id === q.id ? { ...x, correct: c.correct_answer ?? undefined, accepted: c.accepted, explanation: c.explanation } : x)),
              }
            : old,
        );
        void queryClient.invalidateQueries({ queryKey: PRACTICE_STATS_KEY(person) });
        void queryClient.invalidateQueries({ queryKey: ['gamification'] });
      })
      .catch((e) => {
        // Checked already (another phone, or an old copy here): the server's copy says how.
        if (e instanceof ApiError && e.code === 'already_checked') void queryClient.invalidateQueries({ queryKey: assessmentKey(a.id) });
        else setCheckError(e);
      })
      .finally(() => setChecking(false));
  };

  const finish = () => {
    setShowNav(false);
    submit.mutate(
      { answers, times: keeper.handIn() },
      {
        onSuccess: () => {
          haptics.success();
          void forget();
        },
        // Handed in already (another phone, or the server graded it when its time ran out): show what the server has.
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'finished') void queryClient.invalidateQueries({ queryKey: assessmentKey(a.id) });
          else haptics.error();
        },
      },
    );
  };
  const askFinish = () => {
    const blank = total - answered;
    if (blank === 0) return finish();
    confirm({ title: 'Finish now?', message: `${blank} ${blank === 1 ? 'question is' : 'questions are'} still blank. Blank answers count as wrong.`, cancel: 'Keep going', confirm: 'Finish', onConfirm: finish });
  };
  const goto = (k: number) => {
    setI(Math.max(0, Math.min(total - 1, k)));
    setCheckError(null);
  };

  const marked = marks.marked.includes(q.id);
  const eliminated = marks.eliminated[q.id] ?? [];
  const toggleMark = () => setMarks((m) => ({ ...m, marked: m.marked.includes(q.id) ? m.marked.filter((x) => x !== q.id) : [...m.marked, q.id] }));
  const toggleEliminate = (letter: string) => {
    const striking = !eliminated.includes(letter);
    // A struck-out choice can't stay the answer.
    if (striking && answers[q.id] === letter) answer(null);
    setMarks((m) => ({ ...m, eliminated: { ...m.eliminated, [q.id]: striking ? [...(m.eliminated[q.id] ?? []), letter] : (m.eliminated[q.id] ?? []).filter((x) => x !== letter) } }));
  };

  const items = a.questions.map((x, k) => {
    const c = checks[x.id];
    const done = answers[x.id] != null && answers[x.id] !== '';
    return { n: k + 1, state: c ? (c.correct ? ('right' as const) : ('wrong' as const)) : done ? ('answered' as const) : ('blank' as const), marked: marks.marked.includes(x.id) };
  });
  const isLast = i === total - 1;
  const rightAnswer = review ? (review.correct_answer ?? review.accepted[0] ?? '') : '';
  const finishLabel = ownPace ? 'Finish the set' : 'Finish and check';

  return (
    <FixedTextScale>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
          <View style={{ flex: 1 }}>
            {/* The top bar: back, the clock, the tools. */}
            <TestTopBar
              left={<BarIcon icon={ChevronLeft} label={a.competition ? 'Go back (the clock keeps running)' : 'Go back: your answers are saved'} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
              center={<RunClock deadline={deadline} onEnd={() => !submit.isPending && finish()} spent={Object.values(a.times).reduce((n, s) => n + s, 0)} paused={paused} onPause={pause} />}
              right={math && <BarIcon icon={CalculatorIcon} label="Calculator" selected={showCalculator} onPress={() => setShowCalculator((v) => !v)} />}
            />

            {paused ? (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
                  <Icon as={Pause} size={24} color={colors.accent} fill={colors.accent} />
                </View>
                <Text variant="title" accessibilityRole="header" style={{ color: colors.ink }}>
                  Paused
                </Text>
                <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center', maxWidth: 300 }}>
                  The clock is stopped and the question is put away. Your answers are saved.
                </Text>
                <Button label="Resume" icon={Play} onPress={() => pause(false)} style={{ marginTop: 8, alignSelf: 'center' }} />
              </View>
            ) : (
              <ScrollView key={q.id} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }} keyboardShouldPersistTaps="handled">
                <QuestionStrip n={i + 1} total={total} marked={marked} onMark={toggleMark} crossOut={q.type === 'mcq' && !review ? crossOut : undefined} onCrossOut={() => setCrossOut((v) => !v)} extra={a.kind === 'practice' && <SaveStar id={q.id} />} />

                {!!q.passage && (
                  <View style={{ borderRadius: 12, backgroundColor: colors.paper2, padding: 14 }}>
                    <RichContent text={q.passage} images={images} links={links} />
                  </View>
                )}
                <RichContent text={q.stem} images={images} links={links} fontSize={17} />

                {q.type === 'mcq' && q.choices ? (
                  <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Answer choices">
                    {LETTERS.filter((l) => q.choices![l] != null).map((l) => (
                      <Choice
                        key={l}
                        letter={l}
                        content={<RichContent text={q.choices![l]} images={images} links={links} displayMath />}
                        selected={answers[q.id] === l}
                        eliminated={eliminated.includes(l)}
                        crossOut={crossOut}
                        locked={!!review}
                        result={review ? (l === review.correct_answer ? 'right' : l === review.answer && !review.correct ? 'wrong' : undefined) : undefined}
                        onSelect={() => answer(answers[q.id] === l ? null : l)}
                        onToggleEliminate={() => toggleEliminate(l)}
                      />
                    ))}
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    <Text variant="micro" style={{ color: colors.ink3 }}>
                      Your answer
                    </Text>
                    {review ? (
                      <Text variant="title3" style={{ color: colors.ink }}>
                        {review.answer || '—'}
                      </Text>
                    ) : (
                      <TypedAnswer kind={own.answer_kind} own={own.own} value={answers[q.id] ?? ''} onChange={(v) => answer(v === '' ? null : v)} />
                    )}
                  </View>
                )}

                {review && (
                  <View accessibilityLiveRegion="polite" style={{ borderRadius: 16, borderWidth: 1, borderColor: review.correct ? colors.good : colors.bad, backgroundColor: review.correct ? colors.goodTint : colors.badTint, padding: 14, gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: review.correct ? colors.good : colors.bad }}>
                        <Icon as={review.correct ? Check : X} size={14} color={colors.paper} strokeWidth={3.2} />
                      </View>
                      <Text variant="headline" style={{ color: colors.ink }}>
                        {review.correct ? 'Right' : 'Not quite'}
                      </Text>
                    </View>
                    <Text variant="subhead" style={{ color: colors.ink2 }}>
                      The answer is{' '}
                      <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                        {rightAnswer}
                      </Text>
                      {!review.correct && review.answer ? `, you answered ${review.answer}` : ''}
                    </Text>
                    {!!review.explanation && (
                      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 6 }}>
                        <Text variant="micro" style={{ color: colors.ink3 }}>
                          Explanation
                        </Text>
                        <RichContent text={review.explanation} images={images} links={links} fontSize={15} />
                      </View>
                    )}
                  </View>
                )}
                {/* Mako the tutor (the API's spec 34): hints and a way through, the answer held back while the work is open. Not in a competition. */}
                {!a.competition && <MakoRow key={q.id} target={{ questionId: q.id, assessmentId: a.id, letters: q.choices ? Object.keys(q.choices) : [], counted: a.kind === 'homework' || a.kind === 'level_check' }} remix={false} />}
                {(submit.isError || checkError != null) && <Notice tone="error" message={describeError(submit.isError ? submit.error : checkError)} />}
              </ScrollView>
            )}

            <TestBottomBar
              index={i}
              total={total}
              answered={answered}
              disabled={paused}
              onBack={() => goto(i - 1)}
              onList={() => setShowNav(true)}
              next={
                ownPace && !review && answers[q.id] ? (
                  <BarButton label={checking ? 'Checking…' : 'Check'} primary onPress={check} disabled={checking || paused} />
                ) : !isLast ? (
                  <BarButton label="Next" primary onPress={() => goto(i + 1)} disabled={paused} />
                ) : (
                  <BarButton label={submit.isPending ? 'Checking…' : 'Finish'} primary onPress={askFinish} disabled={submit.isPending || paused} />
                )
              }
            />
          </View>
        </SafeAreaView>

        {/* The question list: a sheet over the set. */}
        <QuestionListSheet
          visible={showNav}
          title={a.title}
          subtitle={`${KIND_LABEL[a.kind]} · ${answered}/${total} answered${a.assignment ? ` · due ${dueShort(a.assignment.due_at, now)}` : ''}`}
          items={items}
          current={i + 1}
          checked={ownPace}
          onGo={(n) => {
            goto(n - 1);
            setShowNav(false);
          }}
          onClose={() => setShowNav(false)}
          footer={<Button label={submit.isPending ? 'Checking…' : finishLabel} icon={Check} onPress={askFinish} loading={submit.isPending} />}
        />

        <CalculatorWidget visible={showCalculator && math && !paused} onClose={() => setShowCalculator(false)} />
      </View>
    </FixedTextScale>
  );
}

/** Saves the question to the student's saved questions (or unsaves it): a star, apart from the bookmark of Mark for Review. */
function SaveStar({ id }: { id: string }) {
  const colors = useColors();
  const saved = useSavedQuestions();
  const save = useSaveQuestion();
  // What it will be once the request under way is done.
  const on = (saved.data ?? []).some((q) => q.id === id) !== (save.isPending && save.variables?.id === id);
  return (
    <Pressable
      onPress={() => save.mutate({ id, on: !on })}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? 'Remove from saved questions' : 'Save this question'}
      style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
      <Icon as={Star} size={18} color={on ? colors.accent : colors.ink2} fill={on ? colors.accent : 'none'} strokeWidth={2} />
    </Pressable>
  );
}
