import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { ArrowRight, Check, ChevronLeft, CircleHelp, Clock3, Dumbbell, RotateCcw, ThumbsDown, ThumbsUp, Trophy, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { BarButton, BarIcon, QuestionListSheet, QuestionStrip, TestBottomBar, TestTopBar } from '@/components/assessment/chrome';
import type { NavItem } from '@/components/assessment/QuestionGrid';
import { RunClock } from '@/components/assessment/RunClock';
import { Button } from '@/components/Button';
import { Chip, type ChipTone } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { AnswerInput, blankParts, fieldsOf, filled, isSelfItem, MarkNote } from '@/components/lesson/AnswerInput';
import { AnswerOf, checkError, Problem } from '@/components/lesson/Blocks';
import { Rich, Tex } from '@/components/lesson/Math';
import { FixedTextScale, Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { attemptKey, isLevelCheck, isStopKind, KIND_NAME, lessonsById, mistakesLeft, plainText, similarPlace, stopOnMap, useAttemptCalls, useLessonHomework, useStartAttempt, type Attempt, type AttemptItem, type FoundationMap, type HomeworkProgress, type ItemState, type PracticeKind } from '@/lib/api/foundation';
import { dueLong } from '@/lib/assignments/format';
import { confirm } from '@/lib/confirm';

import { FinishOther, SimilarAfter, useNextSimilar } from './Mistakes';
import { openAttempt } from './route';

// A practice of the Foundation course, full screen (the web's FoundationRun;
// spec 41.8), on the test screens' paper and chrome (components/assessment).
// Own pace (warm-up, class work, homework, extra practice): one exercise at a
// time, checked on the server, two tries each (an answer in the wrong form or
// one that can't be read uses none), then the book's answer; a drawing or an
// explanation is compared with the answer ("I got it" / "Not yet"). A test
// (level check, stop checkpoint, month test): every exercise answered and
// saved as you go, with seconds per exercise, a countdown when it has a time
// limit (a late hand-in is marked all the same), handed in whole and marked
// together; then the result. Every call answers the whole attempt, which
// replaces the copy here. When checking is down nothing is lost: what was
// typed stays, nothing is used up. It needs the connection.

/** Where an attempt belongs: its title, a line under it, and where leaving goes. */
export function placeOf(a: Attempt, map: FoundationMap | undefined): { title: string; sub: string; back: Href; backLabel: string; /** The lesson whose steps a wrong level check answer links to. */ lessonId?: string } {
  if (a.kind === 'checkpoint') {
    const u = map?.units.find((x) => x.id === a.place);
    return { title: u ? `Stop ${u.number} checkpoint` : 'Stop checkpoint', sub: u?.stop.university ?? '', back: u ? { pathname: '/foundation/stops/[unitId]', params: { unitId: u.id } } : '/foundation', backLabel: u ? 'Back to the stop' : 'Back to the course' };
  }
  if (a.kind === 'month_test') {
    const t = map?.tests.find((x) => x.id === a.place);
    return { title: t ? `Month ${t.month} test` : 'Month test', sub: 'Practice only: it doesn’t count for your grades.', back: '/foundation', backLabel: 'Back to the course' };
  }
  if (isStopKind(a.kind)) {
    // An extra stop's part: its place is the stop; its lesson (for "Back to step") comes from the map.
    const at = stopOnMap(map, a.place);
    return { title: KIND_NAME[a.kind], sub: at ? at.stop.title : 'Extra stop', back: { pathname: '/foundation/extra-stops/[stopId]', params: { stopId: a.place } }, backLabel: 'Back to the extra stop', lessonId: at?.lesson.id };
  }
  if (a.kind === 'homework_similar') {
    // A homework mistake's similar problem: its place is the lesson and the mistake.
    const { lessonId } = similarPlace(a.place);
    const of = lessonsById(map).get(lessonId);
    return { title: KIND_NAME[a.kind], sub: of ? plainText(of.title) : '', back: { pathname: '/foundation/lessons/[lessonId]/homework', params: { lessonId } }, backLabel: 'Back to your mistakes', lessonId };
  }
  const l = lessonsById(map).get(a.place);
  return { title: l ? `${KIND_NAME[a.kind]}, lesson ${l.number}` : KIND_NAME[a.kind], sub: l ? plainText(l.title) : '', back: { pathname: '/foundation/lessons/[lessonId]/[part]', params: { lessonId: a.place, part: 'practice' } }, backLabel: 'Back to the lesson', lessonId: a.place };
}

export type Where = ReturnType<typeof placeOf>;

/** Leaves the run: to the screen it came from, else to where it belongs. */
const leave = (where: Where) => (router.canGoBack() ? router.back() : router.replace(where.back));

export function FoundationRun({ a, where }: { a: Attempt; where: Where }) {
  if (a.kind === 'homework_similar') return <Similar key={a.id} a={a} where={where} />;
  if (a.own_pace) return <OwnPace key={a.id} a={a} where={where} />;
  if (a.finished_at) return <Results a={a} where={where} />;
  return <TestRun key={a.id} a={a} where={where} />;
}

// --- The frame ----------------------------------------------------------------

function Frame({ where, middle, children, bottom, onLeave, leaveLabel }: { where: Where; middle: ReactNode; children: ReactNode; bottom: ReactNode; onLeave: () => void; leaveLabel: string }) {
  const colors = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bar }} edges={['top']}>
      <TestTopBar left={<BarIcon icon={ChevronLeft} label={leaveLabel} onPress={onLeave} />} center={middle} />
      <AboveKeyboard>
        <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 14 }} accessibilityLabel={where.title}>
          {children}
        </ScrollView>
        {bottom}
      </AboveKeyboard>
    </SafeAreaView>
  );
}

function Middle({ title, line }: { title: string; line: string }) {
  const colors = useColors();
  return (
    <View style={{ alignItems: 'center', maxWidth: 220 }}>
      <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
        {title}
      </Text>
      <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {line}
      </Text>
    </View>
  );
}

/** The exercise's head: its number, its source, and the set's instruction with the problem. */
function Exercise({ a, x, n, children }: { a: Attempt; x: AttemptItem; n: number; children?: ReactNode }) {
  const colors = useColors();
  const it = x.item;
  const set = a.sets[it.set];
  return (
    <View style={{ gap: 14 }}>
      {a.items.length > 1 && <QuestionStrip n={n} total={a.items.length} marked={false} />}
      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        {set?.book ? `${set.book}, ` : ''}page {it.page}, exercise {it.number}
      </Text>
      <View style={{ gap: 8 }}>
        {set ? <Rich text={set.instruction} size={15} color={colors.ink2} /> : null}
        <Problem it={it} figures={a.figures} />
      </View>
      {children}
    </View>
  );
}

function TheAnswer({ a, x }: { a: Attempt; x: AttemptItem }) {
  const colors = useColors();
  const it = x.item;
  if (!it.answer && !it.answer_figure) return null;
  return (
    <View style={{ borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon as={Check} size={13} color={colors.good} strokeWidth={3} />
        <Text variant="micro" style={{ color: colors.good }}>
          The answer
        </Text>
      </View>
      <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={it.answer_figure ? a.figures[it.answer_figure] : null} />
    </View>
  );
}

/** What the student typed, as the server read it (else as typed). */
function Typed({ x }: { x: AttemptItem }) {
  const colors = useColors();
  const fields = fieldsOf(x.item);
  const s = x.state;
  if (!s.parts.some((p) => p.trim()))
    return (
      <Text variant="subhead" style={{ color: colors.ink3 }}>
        No answer
      </Text>
    );
  return (
    <View style={{ gap: 4 }}>
      {s.parts.map((p, i) => (
        <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 }}>
          {fields.length > 1 && (
            <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
              {fields[i]?.label ?? `Part ${i + 1}`}:
            </Text>
          )}
          {s.marks[i]?.read ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Tex tex={s.marks[i]!.read!} size={16} />
            </ScrollView>
          ) : (
            <Text variant="callout" style={{ color: colors.ink }}>
              {p || '—'}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

const RESULT_PILL: Record<string, { tone: ChipTone; text: string }> = {
  right: { tone: 'good', text: 'Right' },
  wrong: { tone: 'bad', text: 'Wrong' },
  form: { tone: 'watch', text: 'Not in the asked form' },
  unreadable: { tone: 'info', text: 'Can’t be read' },
  blank: { tone: 'neutral', text: 'No answer' },
};

function ErrorNote({ error }: { error: unknown }) {
  const colors = useColors();
  return (
    <View accessibilityRole="alert" style={{ borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 14, paddingVertical: 10 }}>
      <Text variant="subhead" style={{ color: colors.ink }}>
        {checkError(error)}
      </Text>
    </View>
  );
}

// --- Own pace -------------------------------------------------------------------

function navOwn(s: ItemState): NavItem['state'] {
  if (s.final) return s.result === 'right' ? 'right' : 'wrong';
  return s.result ? 'answered' : 'blank';
}

/** A mistake's similar problem: one exercise at its own pace, then the next one or the way back to the mistakes. */
function Similar({ a, where }: { a: Attempt; where: Where }) {
  const { lessonId, itemId } = similarPlace(a.place);
  const homework = useLessonHomework(lessonId);
  const m = homework.data?.mistakes.find((x) => x.item === itemId);
  const similar = useNextSimilar(lessonId, { replace: true, onNone: () => leave(where) });
  const enough = !!m && (m.similar_right >= m.similar_needed || m.exhausted);
  const right = a.items[0]?.state.result === 'right';
  return (
    <OwnPace
      a={a}
      where={where}
      single={{
        line: m ? `${Math.min(m.similar_right, m.similar_needed)} of ${m.similar_needed} right` : '',
        after: (
          <>
            <SimilarAfter m={m} right={right} loading={homework.isFetching && !similar.pending} />
            {similar.other && <FinishOther id={similar.other} replace />}
            {similar.error && <ErrorNote error={similar.failure} />}
          </>
        ),
        next: !homework.isError && (homework.isFetching || !m || !enough) ? <BarButton label={similar.pending ? 'Opening…' : 'Next problem'} primary onPress={() => similar.go(itemId)} disabled={similar.pending || homework.isFetching} /> : <BarButton label="Done" primary onPress={() => leave(where)} />,
      }}
    />
  );
}

/** One exercise by itself, with something of its own after it (a similar problem): no list, no summary. */
type Single = { /** Under the title. */ line: string; after: ReactNode; next: ReactNode };

function SingleBar({ onLeave, next }: { onLeave: () => void; next: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.bar, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: insets.bottom }}>
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12 }}>
        <BarButton label="Your mistakes" onPress={onLeave} />
        {next}
      </View>
    </View>
  );
}

function OwnPace({ a, where, single }: { a: Attempt; where: Where; single?: Single }) {
  const colors = useColors();
  const calls = useAttemptCalls(a.id);
  const [summary, setSummary] = useState(() => a.finished_at != null && !single);
  const [i, setI] = useState(() => Math.max(0, a.items.findIndex((x) => !x.state.final)));
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [showNav, setShowNav] = useState(false);
  const total = a.items.length;
  const x = a.items[Math.min(i, total - 1)]!;
  const it = x.item;
  const fields = fieldsOf(it);
  const self = isSelfItem(it);
  const s = x.state;
  const draft = drafts[it.id] ?? (s.parts.length ? s.parts : blankParts(it));
  const finalCount = a.items.filter((y) => y.state.final).length;
  const allFinal = finalCount === total;

  const go = (n: number) => {
    setError(null);
    setI(Math.max(0, Math.min(total - 1, n)));
  };
  const nextOpen = () => {
    const after = a.items.findIndex((y, k) => k > i && !y.state.final);
    const before = a.items.findIndex((y) => !y.state.final);
    return after >= 0 ? after : before;
  };
  const run = async (job: () => Promise<Attempt>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const after = await job();
      const now = after.items.find((y) => y.item.id === it.id)?.state;
      if (now?.result === 'right') haptics.success();
      else if (now?.result === 'wrong') haptics.error();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const check = () => {
    if (!filled(draft) || s.final) return;
    void run(() => calls.check(it.id, draft));
  };

  if (summary) return <OwnSummary a={a} where={where} onOpen={(n) => (setSummary(false), go(n))} />;

  const nav: NavItem[] = a.items.map((y, k) => ({ n: k + 1, state: navOwn(y.state), marked: false }));
  const nextStep = allFinal && single ? (
    single.next
  ) : allFinal ? (
    <BarButton label="Finish" primary onPress={() => setSummary(true)} />
  ) : s.final || self ? (
    <BarButton label="Next" primary onPress={() => go(nextOpen() >= 0 ? nextOpen() : i + 1)} />
  ) : (
    <BarButton label={busy ? 'Checking…' : 'Check'} primary onPress={check} disabled={!filled(draft) || busy} />
  );
  return (
    <Frame
      where={where}
      onLeave={() => leave(where)}
      leaveLabel={`Go back: ${where.backLabel.toLowerCase()}. What you checked is kept`}
      middle={<Middle title={where.title} line={single ? single.line : `${finalCount} of ${total} done`} />}
      bottom={
        <>
          {single ? <SingleBar onLeave={() => leave(where)} next={nextStep} /> : <TestBottomBar index={i} total={total} answered={finalCount} onBack={() => go(i - 1)} onList={() => setShowNav(true)} next={nextStep} />}
          <QuestionListSheet
            visible={showNav}
            title={where.title}
            subtitle={`${finalCount} of ${total} done`}
            items={nav}
            current={i + 1}
            checked
            onGo={(n) => {
              go(n - 1);
              setShowNav(false);
            }}
            onClose={() => setShowNav(false)}
            footer={<Button label={allFinal ? 'Finish' : 'Stop for now: it is saved'} onPress={() => (setShowNav(false), allFinal ? setSummary(true) : leave(where))} />}
          />
        </>
      }>
      <Exercise key={it.id} a={a} x={x} n={i + 1}>
        {self ? (
          <SelfCheck a={a} x={x} busy={busy} onSay={(right) => void run(() => calls.self(it.id, right))} />
        ) : s.final ? (
          <>
            <MarkNote result={s.result} marks={s.marks} parts={fields} mode="own" />
            {s.result !== 'right' && (
              <Text variant="subhead" style={{ color: colors.ink2 }}>
                No tries left. Look at the answer and find the difference.
              </Text>
            )}
            <TheAnswer a={a} x={x} />
          </>
        ) : (
          <>
            <AnswerInput parts={fields} form={it.form} choices={it.choices} value={draft} onChange={(v) => setDrafts((d) => ({ ...d, [it.id]: v }))} onEnter={check} disabled={busy} name={`Your answer to exercise ${i + 1}`} paper />
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              {s.tries_left === 1 ? 'One try left.' : `${s.tries_left} tries.`} An answer in the wrong form, or one we can’t read, doesn’t use a try.
            </Text>
            {!error && s.result ? <MarkNote result={s.result} marks={s.marks} parts={fields} mode="own" triesLeft={s.tries_left} /> : null}
          </>
        )}
        {error ? <ErrorNote error={error} /> : null}
        {allFinal && single?.after}
        {allFinal && !single && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12 }}>
            <Icon as={Trophy} size={20} color={colors.watch} />
            <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
              Every exercise is done.
            </Text>
            <Button label="See the summary" onPress={() => setSummary(true)} />
          </View>
        )}
      </Exercise>
    </Frame>
  );
}

/** A drawing or an explanation: the answer is open; the student says whether they got it. It never counts in a score. */
function SelfCheck({ a, x, busy, onSay }: { a: Attempt; x: AttemptItem; busy: boolean; onSay: (right: boolean) => void }) {
  const colors = useColors();
  const s = x.state;
  return (
    <View style={{ gap: 12 }}>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Do this one on paper. Then compare your work with the answer.
      </Text>
      <TheAnswer a={a} x={x} />
      {s.final ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon as={s.result === 'right' ? ThumbsUp : ThumbsDown} size={16} color={s.result === 'right' ? colors.good : colors.watch} />
          <Text variant="subhead" style={{ color: colors.ink }}>
            {s.result === 'right' ? 'You said you got it.' : 'You said not yet. Look at it again later.'}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
            Did you get it?
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button label="I got it" icon={ThumbsUp} variant="tonal" disabled={busy} onPress={() => onSay(true)} />
            <Button label="Not yet" icon={ThumbsDown} variant="secondary" disabled={busy} onPress={() => onSay(false)} />
          </View>
        </View>
      )}
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        This one doesn’t count in your score.
      </Text>
    </View>
  );
}

/** The XP the request that finished the attempt earned (the API sends it only in that response). */
function XpEarned({ a }: { a: Attempt }) {
  const colors = useColors();
  if (!a.xp_awarded) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`You earned ${a.xp_awarded} XP`}>
      <Icon as={Trophy} size={16} color={colors.good} />
      <Text variant="subhead" weight="bold" style={{ color: colors.good }}>
        +{a.xp_awarded} XP
      </Text>
    </View>
  );
}

/** A page after a run (an own-pace summary, a test's result): the way back at the top, on the paper. */
function Page({ where, children }: { where: Where; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: insets.bottom + 32, gap: 14 }}>
      <Pressable onPress={() => leave(where)} accessibilityRole="button" accessibilityLabel={where.backLabel} style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, opacity: pressed ? 0.6 : 1 })}>
        <Icon as={ChevronLeft} size={18} color={colors.ink2} />
        <Text variant="subhead" weight="semiBold" style={{ color: colors.ink2 }}>
          {where.backLabel}
        </Text>
      </Pressable>
      {children}
    </ScrollView>
  );
}

/** The homework is answered, and some of it ended wrong: the way to put that right, while it is fresh. */
function ReviseNow({ lessonId, p }: { lessonId: string; p: HomeworkProgress }) {
  const colors = useColors();
  const left = mistakesLeft(p);
  return (
    <View style={{ borderRadius: 16, backgroundColor: colors.accentTint, padding: 16, gap: 10 }}>
      <Text variant="headline" style={{ color: colors.ink }}>
        {left === 1 ? 'One more thing: a mistake to put right' : `One more thing: ${left} mistakes to put right`}
      </Text>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        See the solution, {p.mako_required ? 'go over it with Mako, ' : ''}then get three like it right. After that the homework is done.
      </Text>
      <Button label="Revise your mistakes" icon={ArrowRight} onPress={() => openRevise(lessonId)} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

/** Out of the full-screen practice first, then to the mistakes. */
function openRevise(lessonId: string) {
  if (router.canGoBack()) router.back();
  router.push({ pathname: '/foundation/lessons/[lessonId]/homework', params: { lessonId } });
}

function OwnSummary({ a, where, onOpen }: { a: Attempt; where: Where; onOpen: (n: number) => void }) {
  const colors = useColors();
  const counted = a.items.filter((x) => !isSelfItem(x.item));
  const right = counted.filter((x) => x.state.result === 'right' && x.state.final).length;
  const done = a.items.filter((x) => x.state.final).length;
  // Homework that ended with mistakes goes on to them; an older API answers 404 and nothing shows.
  const homework = useLessonHomework(a.place, a.kind === 'homework_core' && !!a.finished_at).data?.progress;
  const toRevise = mistakesLeft(homework) > 0;
  return (
    <Page where={where}>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 10 }}>
        {where.sub ? (
          <Text variant="micro" style={{ color: colors.ink3 }}>
            {where.sub}
          </Text>
        ) : null}
        <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
          {where.title}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8 }}>
          <Text variant="title3" style={{ color: colors.ink2 }}>
            <Text style={{ fontSize: 40, lineHeight: 46, color: colors.ink }} weight="extraBold">
              {a.result?.correct ?? right}
            </Text>{' '}
            of {a.result?.total ?? counted.length} right
          </Text>
          {a.result && <Chip tone={a.result.percent >= 80 ? 'good' : a.result.percent >= 50 ? 'watch' : 'neutral'} label={`${a.result.percent}%`} />}
          <XpEarned a={a} />
        </View>
        {!a.finished_at && (
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {done} of {a.items.length} done so far
          </Text>
        )}
        {a.due_at && (
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            Due {dueLong(a.due_at)}
          </Text>
        )}
      </View>
      {homework && toRevise && <ReviseNow lessonId={a.place} p={homework} />}
      {a.items.map((x, k) => {
        const pill = isSelfItem(x.item) ? { tone: 'neutral' as const, text: x.state.final ? (x.state.result === 'right' ? 'Got it' : 'Not yet') : 'To do' } : x.state.final ? RESULT_PILL[x.state.result ?? 'blank']! : { tone: 'neutral' as const, text: 'To do' };
        return (
          <Pressable key={x.item.id} onPress={() => onOpen(k)} accessibilityRole="button" accessibilityLabel={`Exercise ${k + 1}: ${pill.text}. Opens it`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.surface, padding: 14 })}>
            <View style={{ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper2 }}>
              <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                {k + 1}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Problem it={x.item} figures={a.figures} />
              {x.state.final && (x.item.answer || x.item.answer_corrected) ? (
                <View style={{ gap: 2 }}>
                  <Text variant="footnote" style={{ color: colors.ink2 }}>
                    Answer:
                  </Text>
                  <AnswerOf answer={x.item.answer} corrected={x.item.answer_corrected} />
                </View>
              ) : null}
            </View>
            <Chip tone={pill.tone} label={pill.text} />
          </Pressable>
        );
      })}
      <Button label={where.backLabel} variant={toRevise ? 'secondary' : 'primary'} onPress={() => leave(where)} />
    </Page>
  );
}

// --- Tests ------------------------------------------------------------------------

const navTest = (parts: string[] | undefined): NavItem['state'] => (parts?.some((p) => p.trim()) ? 'answered' : 'blank');
/** What a test saves for an exercise: its parts, or nothing (an empty list) when every field is empty. */
const toSave = (parts: string[]) => (parts.some((p) => p.trim()) ? parts : []);

function TestRun({ a, where }: { a: Attempt; where: Where }) {
  const colors = useColors();
  const qc = useQueryClient();
  const calls = useAttemptCalls(a.id);
  const [drafts, setDrafts] = useState<Record<string, string[]>>(() => Object.fromEntries(a.items.map((x) => [x.item.id, x.state.parts.length ? x.state.parts : blankParts(x.item)])));
  const [i, setI] = useState(() => Math.max(0, a.items.findIndex((x) => !x.state.parts.some((p) => p.trim()))));
  const [showNav, setShowNav] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState<'saved' | 'saving' | 'failed'>('saved');
  const [timeUp, setTimeUp] = useState(() => a.deadline_at != null && Date.parse(a.deadline_at) <= Date.now());
  const total = a.items.length;
  const x = a.items[i]!;
  const it = x.item;

  // Seconds on each exercise: counted while it is on screen and the app is in front.
  const seconds = useRef<Record<string, number>>(Object.fromEntries(a.items.map((y) => [y.item.id, y.state.seconds])));
  useEffect(() => {
    const id = it.id;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') seconds.current[id] = Math.min(21600, (seconds.current[id] ?? 0) + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [it.id]);

  // Answers go to the server a moment after typing stops, when the exercise changes, and when the app goes to the background.
  const draftsRef = useRef(drafts);
  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = async () => {
    clearTimeout(timer.current);
    const ids = [...pending.current];
    pending.current.clear();
    if (ids.length === 0) return;
    const answers = Object.fromEntries(ids.map((id) => [id, toSave(draftsRef.current[id] ?? [])]));
    setSaved('saving');
    try {
      await calls.save(answers, { ...seconds.current });
      setSaved(pending.current.size ? 'saving' : 'saved');
    } catch (e) {
      ids.forEach((id) => pending.current.add(id));
      setSaved('failed');
      // Handed in elsewhere (another phone, the website): show it as it is now.
      if (e instanceof ApiError && e.code === 'attempt_finished') void qc.invalidateQueries({ queryKey: attemptKey(a.id) });
    }
  };
  const flushNow = useEffectEvent(() => void flush());
  const change = (id: string, v: string[]) => {
    setDrafts((d) => ({ ...d, [id]: v }));
    pending.current.add(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushNow();
    });
    return () => {
      sub.remove();
      flushNow();
    };
  }, []);

  const go = (n: number) => {
    void flush();
    setI(Math.max(0, Math.min(total - 1, n)));
  };
  const answered = a.items.filter((y) => navTest(drafts[y.item.id]) === 'answered').length;
  const blanks = total - answered;
  const handIn = async () => {
    setSubmitting(true);
    setError(null);
    clearTimeout(timer.current);
    pending.current.clear();
    try {
      const answers = Object.fromEntries(a.items.map((y) => [y.item.id, toSave(drafts[y.item.id] ?? [])]));
      await calls.submit(answers, { ...seconds.current });
      haptics.success();
    } catch (e) {
      setError(e);
      haptics.error();
    } finally {
      setSubmitting(false);
    }
  };
  const askHandIn = () => {
    setShowNav(false);
    if (blanks === 0) return void handIn();
    confirm({ title: 'Hand it in now?', message: `${blanks} ${blanks === 1 ? 'exercise is' : 'exercises are'} still blank. A blank answer counts as wrong.`, confirm: 'Hand in', cancel: 'Keep going', onConfirm: () => void handIn() });
  };
  const isLast = i === total - 1;
  const savedWord = saved === 'saving' ? 'Saving…' : saved === 'failed' ? 'Not saved yet. It will try again.' : 'Saved';

  return (
    <FixedTextScale>
      <Frame
        where={where}
        onLeave={() => {
          void flush();
          leave(where);
        }}
        leaveLabel={a.deadline_at ? 'Go back: your answers are saved, and the clock keeps running' : 'Go back: your answers are saved'}
        middle={a.deadline_at ? <RunClock deadline={Date.parse(a.deadline_at)} onEnd={() => setTimeUp(true)} spent={0} paused={false} onPause={() => undefined} /> : <Middle title={where.title} line={`${answered} of ${total} answered`} />}
        bottom={
          <>
            <TestBottomBar index={i} total={total} answered={answered} onBack={() => go(i - 1)} onList={() => setShowNav(true)} next={isLast ? <BarButton label={submitting ? 'Handing in…' : 'Hand in'} primary onPress={askHandIn} disabled={submitting} /> : <BarButton label="Next" primary onPress={() => go(i + 1)} />} />
            <QuestionListSheet
              visible={showNav}
              title={where.title}
              subtitle={`${answered} of ${total} answered · ${savedWord}`}
              items={a.items.map((y, k) => ({ n: k + 1, state: navTest(drafts[y.item.id]), marked: false }))}
              current={i + 1}
              onGo={(n) => {
                go(n - 1);
                setShowNav(false);
              }}
              onClose={() => setShowNav(false)}
              footer={<Button label="Hand in" onPress={askHandIn} loading={submitting} />}
            />
          </>
        }>
        {timeUp && (
          <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 14, paddingVertical: 12 }}>
            <Icon as={Clock3} size={18} color={colors.watch} />
            <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
              The time is up. You can still finish and hand it in: it will be marked as late.
            </Text>
          </View>
        )}
        {i === 0 && !timeUp && (
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {isLevelCheck(a.kind) ? `Answer every exercise, then hand it in. It is marked when you hand it in. You need ${a.pass_percent ?? 80}% to pass.` : `${a.time_limit_minutes ? `${a.time_limit_minutes} minutes. ` : ''}Answer every exercise, then hand it in. It is practice: it doesn’t count for your grades.`}
          </Text>
        )}
        <Exercise key={it.id} a={a} x={x} n={i + 1}>
          {isSelfItem(it) ? (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              This one is done on paper. It doesn’t count in the score.
            </Text>
          ) : (
            <AnswerInput parts={fieldsOf(it)} form={it.form} choices={it.choices} value={drafts[it.id] ?? blankParts(it)} onChange={(v) => change(it.id, v)} onEnter={() => (isLast ? askHandIn() : go(i + 1))} name={`Your answer to exercise ${i + 1}`} paper />
          )}
          <Text variant="caption" weight="medium" accessibilityLiveRegion="polite" style={{ color: saved === 'failed' ? colors.watch : colors.ink3 }}>
            {savedWord}
          </Text>
          {error ? <ErrorNote error={error} /> : null}
        </Exercise>
      </Frame>
    </FixedTextScale>
  );
}

// --- A test's result -----------------------------------------------------------

function Results({ a, where }: { a: Attempt; where: Where }) {
  const colors = useColors();
  const start = useStartAttempt();
  const r = a.result;
  const level = isLevelCheck(a.kind);
  // An extra stop's new level check is taken again (its exercises swapped, as a lesson's); "more practice" is the lesson's own.
  const stop = a.kind === 'stop_level_check';
  const passed = r?.passed ?? false;
  const wrong = a.items.filter((x) => !isSelfItem(x.item) && x.state.result !== 'right');
  const again = (kind: PracticeKind) => start.mutate({ kind, place: a.place }, { onSuccess: (n) => openAttempt(n.id, true) });
  const startError = start.error instanceof ApiError && start.error.code === 'no_extra_practice' ? 'There are no more exercises like these right now. Go back to the steps you missed, then try the level check again.' : start.error ? checkError(start.error) : null;
  return (
    <Page where={where}>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 12 }}>
        {where.sub ? (
          <Text variant="micro" style={{ color: colors.ink3 }}>
            {where.sub}
          </Text>
        ) : null}
        <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
          {where.title}
        </Text>
        {r && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View accessible accessibilityLabel={`${r.percent} percent`} style={{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: passed ? colors.goodTint : colors.watchTint }}>
              <Text weight="extraBold" style={{ fontSize: 24, color: passed ? colors.good : colors.watch, fontVariant: ['tabular-nums'] }}>
                {r.percent}%
              </Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="title3" style={{ color: colors.ink }}>
                {r.correct} of {r.total} right
              </Text>
              {r.passed != null && (
                <Text variant="subhead" style={{ color: colors.ink2 }}>
                  {r.passed ? `Passed. You needed ${a.pass_percent}%.` : `Not passed yet. You need ${a.pass_percent}% to pass.`}
                </Text>
              )}
              {a.late && (
                <Text variant="subhead" style={{ color: colors.ink2 }}>
                  Handed in after the time limit, and marked all the same.
                </Text>
              )}
              <XpEarned a={a} />
            </View>
          </View>
        )}
        <View style={{ gap: 8 }}>
          {level && !stop && !passed && wrong.length > 0 && <Button label="More practice" icon={Dumbbell} onPress={() => again('extra_practice')} loading={start.isPending && start.variables?.kind === 'extra_practice'} disabled={start.isPending} />}
          {level && <Button label="Try the level check again" icon={RotateCcw} variant="secondary" onPress={() => again(a.kind)} loading={start.isPending && start.variables?.kind === a.kind} disabled={start.isPending} />}
          <Button label={where.backLabel} variant={level && !passed ? 'plain' : 'primary'} onPress={() => leave(where)} />
        </View>
        {startError && (
          <View accessibilityRole="alert" style={{ borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 14, paddingVertical: 10 }}>
            <Text variant="subhead" style={{ color: colors.ink }}>
              {startError}
            </Text>
          </View>
        )}
        {level && !passed && wrong.length > 0 && (
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {stop ? 'Each wrong answer below links to the step that teaches it. A new try has new exercises of the same kind.' : 'Each wrong answer below links to the step that teaches it. A new try of the level check has new exercises of the same kind.'}
          </Text>
        )}
      </View>
      {a.items.map((x, k) => (
        <ResultItem key={x.item.id} a={a} x={x} n={k + 1} lessonId={where.lessonId} />
      ))}
    </Page>
  );
}

function ResultItem({ a, x, n, lessonId }: { a: Attempt; x: AttemptItem; n: number; lessonId?: string }) {
  const colors = useColors();
  const s = x.state;
  const self = isSelfItem(x.item);
  const pill = RESULT_PILL[s.result ?? 'blank']!;
  const set = a.sets[x.item.set];
  const icon = s.result === 'right' ? Check : s.result === 'blank' ? CircleHelp : X;
  return (
    <View style={{ overflow: 'hidden', borderRadius: 16, borderWidth: 1, borderColor: s.result === 'right' || self ? colors.line : colors.bad + '4d', backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: colors.line, paddingHorizontal: 14, paddingVertical: 10 }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper2 }}>
          <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
            {n}
          </Text>
        </View>
        {self ? <Chip label="On paper, not counted" /> : <Chip tone={pill.tone} icon={icon} label={pill.text} />}
        {isLevelCheck(a.kind) && lessonId && s.result !== 'right' && !self && x.item.step != null && (
          <Pressable
            onPress={() => {
              // Out of the full-screen result first, then to the step.
              if (router.canGoBack()) router.back();
              router.push({ pathname: '/foundation/lessons/[lessonId]/[part]', params: { lessonId, part: String(x.item.step) } });
            }}
            accessibilityRole="link"
            accessibilityLabel={`Back to step ${x.item.step}`}
            style={({ pressed }) => ({ marginLeft: 'auto', minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, opacity: pressed ? 0.6 : 1 })}>
            <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
              Back to step {x.item.step}
            </Text>
            <Icon as={ArrowRight} size={13} color={colors.accent} />
          </Pressable>
        )}
      </View>
      <View style={{ padding: 14, gap: 12 }}>
        <View style={{ gap: 6 }}>
          {set ? <Rich text={set.instruction} size={13} color={colors.ink2} /> : null}
          <Problem it={x.item} figures={a.figures} />
        </View>
        {!self && (
          <View style={{ borderRadius: 12, backgroundColor: colors.paper2, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
            <Text variant="micro" style={{ color: colors.ink2 }}>
              Your answer
            </Text>
            <Typed x={x} />
          </View>
        )}
        {(s.result === 'form' || s.result === 'unreadable') && <MarkNote result={s.result} marks={s.marks} parts={fieldsOf(x.item)} mode="test" />}
        <TheAnswer a={a} x={x} />
      </View>
    </View>
  );
}
