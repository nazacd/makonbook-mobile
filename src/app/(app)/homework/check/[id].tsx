import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, ListChecks, Undo2, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRichImages } from '@/components/assignments/teacher';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { RichContent } from '@/components/practice/RichContent';
import { ProgressBar } from '@/components/Progress';
import { GiveSheet } from '@/components/sets/GiveSheet';
import { QuestionCheck } from '@/components/sets/QuestionCheck';
import { answerOf, isMissing, markedError, printedNumber, questions } from '@/components/sets/words';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { checkQuestion, nextToCheck, useReloadHomework, useSet, useSetQuestions } from '@/lib/api/sets';
import type { CheckAnswer, CheckStep, QuestionSaved, SetQuestion } from '@/lib/sets/types';

// Checking a set read from a PDF, full screen: only the questions that need a
// look, one after another, each answer bringing the next. Undo goes back over
// what was just done. "All" lists every question of the set (`all`); one
// opened from there is looked at the same way, and leads back to the list.

type Shown = Pick<CheckStep, 'images'> & { question: SetQuestion | null; left: number; done: number };

export default function CheckScreen() {
  const { id, all } = useLocalSearchParams<{ id: string; all?: string }>();
  const queryClient = useQueryClient();
  const reload = useReloadHomework();
  const [step, setStep] = useState<Shown | null>(null);
  const [list, setList] = useState(all === '1');
  /** Opened from the list. */
  const [one, setOne] = useState<SetQuestion | null>(null);
  /** What was just answered here, newest last. */
  const [trail, setTrail] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [giving, setGiving] = useState(false);
  const set = useSet(id);
  const every = useSetQuestions(id, list || one != null);

  const first = useMutation({ mutationFn: () => nextToCheck(id), onSuccess: setStep });
  const { mutate: load } = first;
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    load();
  }, [load]);

  // Whatever changed here, the lists outside are read again when it is left.
  const changed = useRef(false);
  useEffect(
    () => () => {
      if (changed.current) reload();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the screen goes
    [],
  );

  const listAgain = () => {
    void queryClient.invalidateQueries({ queryKey: ['teacher-homework', 'questions', id] });
    void queryClient.invalidateQueries({ queryKey: ['teacher-homework', 'set', id] });
  };
  const said = (n: number | undefined) => setNote(n ? `${n === 1 ? 'One finished homework was' : `${n} finished homeworks were`} marked again with the new answer.` : null);

  const answer = useMutation({
    mutationFn: ({ q, a }: { q: SetQuestion; a: CheckAnswer }) => checkQuestion(id, q.id, a),
    onSuccess: (r, { q, a }) => {
      changed.current = true;
      if (a.do === 'undo') haptics.selection();
      else haptics.success();
      said(r.marked_again);
      // A new typed answer: how it will be marked, before it is forgotten. Undo is beside it.
      const c = a.do === 'answer' ? r.checked?.counts : null;
      if (c && c.examples.length > 0 && !r.marked_again) setNote(`Question ${r.checked!.number}: ${c.examples.join(' · ')} ${c.examples.length === 1 ? 'is' : 'are'} marked right.`);
      listAgain();
      if (one) {
        // Seen from the list: back to it, and the check goes on from what the server says.
        setOne(null);
        setStep(r);
        return;
      }
      if (a.do === 'undo') {
        setTrail((t) => t.filter((x) => x !== q.id));
        // The question itself comes back, not the next one in order.
        setStep({ ...r, question: r.checked ?? r.question });
      } else {
        setTrail((t) => [...t.filter((x) => x !== q.id), q.id]);
        setStep(r);
      }
    },
    onError: () => haptics.error(),
  });

  const saved = (r: QuestionSaved) => {
    changed.current = true;
    said(r.marked_again);
    listAgain();
    queryClient.setQueryData(['teacher-homework', 'set', id], r.set);
    if (one) return setOne(r.question);
    // Still on the screen, with its new text: the teacher says when it is right.
    setStep((s) => s && { ...s, left: r.set.to_check, images: { ...s.images, ...r.images }, question: r.question });
  };

  const undo = () => {
    const last = trail.at(-1);
    if (!last || answer.isPending) return;
    answer.mutate({ q: { id: last } as SetQuestion, a: { do: 'undo' } });
  };

  // Android's back: out of the question to the list, over the last answer, then out.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (one) setOne(null);
      else if (list && all !== '1') setList(false);
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [one, list, all]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/homework/set/[id]', params: { id } }));
  const total = (step?.left ?? 0) + (step?.done ?? 0);
  const error = answer.isError ? markedError(answer.error) : null;
  const busy = answer.isPending ? (answer.variables?.a.do ?? null) : null;
  // The one shown is only kept in the state: its question again after an edit.
  const q = step?.question ?? null;

  if (one)
    return (
      <Frame title={set.data?.title} left={<Bar icon={ArrowLeft} label="Back to all questions" onPress={() => setOne(null)} />}>
        <QuestionCheck key={`${one.id}-${one.edited}-${one.stem.length}`} set={id} q={one} images={every.data?.images ?? {}} busy={busy} error={error} onAnswer={(a) => answer.mutate({ q: one, a })} onSaved={saved} />
      </Frame>
    );

  if (list)
    return (
      <Frame title={set.data ? `${set.data.title} · ${questions(set.data.questions)}` : undefined} left={<Bar icon={all === '1' ? X : ArrowLeft} label={all === '1' ? 'Close' : 'Back to the check'} onPress={() => (all === '1' ? leave() : setList(false))} />}>
        {note && <Said text={note} />}
        {every.data ? (
          <Everything items={every.data.questions} images={every.data.images} onOpen={(x) => (answer.reset(), setNote(null), setOne(x))} />
        ) : every.isError ? (
          <ErrorState title="Couldn’t load the questions" message={describeError(every.error)} onRetry={() => void every.refetch()} retrying={every.isFetching} />
        ) : (
          <Waiting />
        )}
      </Frame>
    );

  return (
    <Frame
      title={step && q ? (step.left > 0 ? `${step.left} left` : 'The last one') : undefined}
      progress={total > 0 ? step!.done / total : undefined}
      left={<Bar icon={X} label="Close: what you checked is saved" onPress={leave} />}
      right={
        <>
          {trail.length > 0 && <Bar icon={Undo2} text="Undo" label="Undo the last answer" onPress={undo} disabled={answer.isPending} />}
          <Bar icon={ListChecks} text="All" label="See all questions" onPress={() => setList(true)} />
        </>
      }>
      {note && <Said text={note} />}
      {!step ? (
        first.isError ? (
          <ErrorState title="Couldn’t open the check" message={describeError(first.error)} onRetry={() => load()} retrying={first.isPending} />
        ) : (
          <Waiting />
        )
      ) : q ? (
        <QuestionCheck key={`${q.id}-${q.edited}-${q.stem.length}`} set={id} q={q} images={step.images} busy={busy} error={error} onAnswer={(a) => answer.mutate({ q, a })} onSaved={saved} />
      ) : (
        <Finished ready={set.data?.questions} fetching={set.isFetching} error={error} onGive={() => setGiving(true)} onAll={() => setList(true)} onLeave={leave} />
      )}
      {giving && set.data && (
        <GiveSheet
          gift={{ set: id, title: set.data.title, questions: set.data.questions, subject: set.data.subject }}
          onClose={() => {
            setGiving(false);
          }}
        />
      )}
    </Frame>
  );
}

function Frame({ title, progress, left, right, children }: { title?: string; progress?: number; left: ReactNode; right?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: insets.top + 56 }}>
        {left}
        <Text variant="headline" numberOfLines={1} accessibilityLiveRegion="polite" style={{ flex: 1, color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {title ?? ''}
        </Text>
        {right}
      </View>
      {progress != null && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
          <ProgressBar value={progress} height={5} />
        </View>
      )}
      {children}
    </View>
  );
}

function Bar({ icon, text, label, onPress, disabled }: { icon: typeof X; text?: string; label: string; onPress: () => void; disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={{ minWidth: 44, height: 44, paddingHorizontal: text ? 10 : 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.4 : 1 }}>
      <Icon as={icon} size={text ? 18 : 22} color={text ? colors.accent : colors.ink} />
      {text && (
        <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
          {text}
        </Text>
      )}
    </Pressable>
  );
}

const Said = ({ text }: { text: string }) => (
  <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
    <Notice tone="success" message={text} />
  </View>
);

const Waiting = () => (
  <View style={{ padding: 16, gap: 12 }}>
    <Skeleton height={28} width="50%" />
    <Skeleton height={90} radius={12} />
    <Skeleton height={56} radius={12} />
    <Skeleton height={56} radius={12} />
  </View>
);

function Finished({ ready, fetching, error, onGive, onAll, onLeave }: { ready: number | undefined; fetching: boolean; error: string | null; onGive: () => void; onAll: () => void; onLeave: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingHorizontal: 16, paddingBottom: insets.bottom + 12, gap: 8 }}>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState picture="emptyAssignments" title="All checked" message={ready == null ? undefined : ready === 0 ? 'Every question is left out, so there is nothing to give.' : `${questions(ready)} ready to give. The set is saved for next time too.`} />
      </View>
      {error && <Notice tone="error" message={error} />}
      <Button label="Give this homework" icon={Check} onPress={onGive} disabled={!ready} loading={fetching && ready == null} />
      <Button label="See all questions" variant="secondary" onPress={onAll} />
      <Button label="Later" variant="plain" onPress={onLeave} />
    </View>
  );
}

const STATE: Record<SetQuestion['state'], { text: string; tone: 'info' | 'neutral' } | null> = { to_check: { text: 'To check', tone: 'info' }, left_out: { text: 'Left out', tone: 'neutral' }, ok: null };

function Everything({ items, images, onOpen }: { items: SetQuestion[]; images: CheckStep['images']; onOpen: (q: SetQuestion) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const img = useRichImages(images);
  return (
    <FlatList
      data={items}
      keyExtractor={(q) => q.id}
      initialNumToRender={6}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: insets.bottom + 24, gap: 10 }}
      ListEmptyComponent={<EmptyState picture="emptyAssignments" title="No questions" />}
      renderItem={({ item: q }) => {
        const state = STATE[q.state];
        const a = answerOf(q);
        return (
          <Tappable
            onPress={() => onOpen(q)}
            radius={16}
            accessibilityRole="button"
            accessibilityLabel={`Question ${q.number}. ${state?.text ?? ''} ${a ? `Answer: ${a}` : 'No answer yet'}`}
            surfaceStyle={{ borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, gap: 8, opacity: q.state === 'left_out' ? 0.6 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26 }}>
              <Text variant="headline" style={{ color: colors.ink, flex: 1, fontVariant: ['tabular-nums'] }}>
                {q.number}
                {printedNumber(q) && (
                  <Text variant="footnote" style={{ color: colors.ink2 }}>
                    {`   number ${printedNumber(q)} in the PDF`}
                  </Text>
                )}
              </Text>
              {state && <Chip label={state.text} tone={state.tone} />}
              <Icon as={ChevronRight} size={16} color={colors.ink3} />
            </View>
            {/* A press on a picture or a wide formula opens the question too. */}
            <View pointerEvents="none">
              {isMissing(q) ? (
                <Text variant="subhead" style={{ color: colors.ink2 }}>
                  It couldn’t be read.
                </Text>
              ) : (
                <RichContent text={q.stem} images={img.images} links={img.links} fontSize={15} />
              )}
            </View>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {a ? 'Answer: ' : 'No answer yet'}
              {a && (
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {a}
                </Text>
              )}
            </Text>
          </Tappable>
        );
      }}
    />
  );
}
