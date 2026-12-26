import { Check, ChevronDown, ChevronUp, Lightbulb, Repeat, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { useAiGate } from '@/components/consent/AiPermission';
import { Icon } from '@/components/Icon';
import { fieldsOf } from '@/components/lesson/AnswerInput';
import { AnswerBox, AnswerOf, BlockCard, Lines, Problem } from '@/components/lesson/Blocks';
import { Rich } from '@/components/lesson/Math';
import { Mako } from '@/components/mascot/Mako';
import { RichContent } from '@/components/practice/RichContent';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { MakoOff } from '@/components/tutor/MakoOff';
import { ReportAnswer } from '@/components/tutor/ReportAnswer';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { extrasOf, useMakoOnMistake, useMistakeSolution, useSimilarProblem, type ExampleLine, type FoundationItem, type FoundationSet, type LessonHomework, type Mistake, type MistakeSolution, type SolutionLine } from '@/lib/api/foundation';
import { useMakoOff } from '@/lib/api/tutor';
import { useNow } from '@/lib/clock';
import { addDays, formatDate, schoolDate } from '@/lib/schedule';

import { openAttempt } from './route';

// A homework mistake and the three things that put it right (the API's spec
// 43.1): its solution, Mako going over it (where he is part of it), and three
// similar problems, one after the other in the practice screen. Each part
// says plainly whether it is done; nothing here counts against anyone.

const ENOUGH = 'There are no more problems like this one, so it’s enough for this mistake.';

/** What an undone step's button looks like: the next thing to do is the filled one. */
const look = (next: boolean) => (next ? ('primary' as const) : ('secondary' as const));

/** Starts a mistake's next similar problem and opens it; says so when none is left or another has to be finished first. */
export function useNextSimilar(lessonId: string, { replace = false, onNone }: { replace?: boolean; /** Nothing left to do for this mistake. */ onNone?: () => void } = {}) {
  const start = useSimilarProblem(lessonId);
  const other = start.error instanceof ApiError && start.error.code === 'similar_open' ? (extrasOf(start.error).attempt_id ?? null) : null;
  const none = start.error instanceof ApiError && start.error.code === 'similar_done';
  return {
    pending: start.isPending,
    /** An open practice to finish first (it has the last problem of this kind in it). */
    other,
    error: start.error && !other && !none ? describeError(start.error) : null,
    failure: start.error,
    go: (itemId: string) => {
      if (start.isPending) return;
      start.mutate(itemId, {
        onSuccess: (r) => (r.attempt ? openAttempt(r.attempt.id, replace) : onNone?.()),
        onError: (e) => e instanceof ApiError && e.code === 'similar_done' && onNone?.(),
      });
    },
  };
}

/** The similar problem that has to be finished first, with the way to it. */
export function FinishOther({ id, replace = false }: { id: string; replace?: boolean }) {
  const colors = useColors();
  return (
    <View accessibilityRole="alert" style={{ borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 14, paddingVertical: 12, gap: 10 }}>
      <Text variant="subhead" style={{ color: colors.ink }}>
        The next problem like this one is in a practice you have open. Finish that first.
      </Text>
      <Button label="Open it" onPress={() => openAttempt(id, replace)} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

export function MistakeCard({ h, m, n, open, onToggle }: { h: LessonHomework; m: Mistake; n: number; open: boolean; onToggle: () => void }) {
  const off = useMakoOff();
  const colors = useColors();
  const it = h.items[m.item];
  const set = h.sets[it?.set ?? ''] as FoundationSet | undefined;
  const steps = [m.solution_opened, ...(h.progress.mako_required ? [m.explained || m.asked] : []), m.similar_right >= m.similar_needed || m.exhausted];
  const left = steps.filter((x) => !x).length;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Mistake ${n}${it ? `, page ${it.page}, exercise ${it.number}` : ''}. ${m.done ? 'Done' : `${left} ${left === 1 ? 'step' : 'steps'} left`}`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: m.done ? colors.goodTint : colors.accentTint }}>
          {m.done ? (
            <Icon as={Check} size={17} color={colors.good} strokeWidth={3} />
          ) : (
            <Text variant="subhead" weight="extraBold" style={{ color: colors.accent }}>
              {n}
            </Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {it ? `Exercise ${it.number}` : `Exercise ${n}`}
          </Text>
          {it && (
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {set?.book ? `${set.book}, ` : ''}page {it.page}
            </Text>
          )}
        </View>
        <Chip label={m.done ? 'Done' : left === steps.length ? 'To revise' : `${left} ${left === 1 ? 'step' : 'steps'} left`} tone={m.done ? 'good' : left === steps.length ? 'neutral' : 'primary'} />
        <Icon as={open ? ChevronUp : ChevronDown} size={18} color={colors.ink3} />
      </Pressable>
      {open && it && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 14, gap: 16 }}>
          <View style={{ gap: 6 }}>
            {set ? <Rich text={set.instruction} size={14} color={colors.ink2} /> : null}
            <Problem it={it} figures={h.figures} />
          </View>
          <Typed it={it} parts={m.parts} />
          <Solution lessonId={h.lesson} m={m} />
          {off ? (
            // Not a step for them: the mistake is revised without him.
            <MakoOff line={h.progress.mako_required ? 'Mako is off. This step is done with him: switch him on to finish it here.' : 'Mako is off. You don’t need him for this: the solution is enough.'} />
          ) : (
            h.progress.mako_required && <MakoStep lessonId={h.lesson} m={m} next={m.solution_opened} until={h.mako_next_at ?? null} />
          )}
          <Similar lessonId={h.lesson} m={m} next={m.solution_opened && (off || !h.progress.mako_required || m.explained || m.asked)} />
        </View>
      )}
    </View>
  );
}

function Typed({ it, parts }: { it: FoundationItem; parts: string[] }) {
  const colors = useColors();
  const fields = fieldsOf(it);
  if (!parts.some((p) => p.trim())) return null;
  return (
    <Text variant="subhead" style={{ color: colors.ink2 }}>
      You wrote:{' '}
      <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
        {parts.map((p, i) => (fields.length > 1 ? `${fields[i]?.label ?? `Part ${i + 1}`}: ${p || '—'}` : p)).join(', ')}
      </Text>
    </Text>
  );
}

/** One of the steps: its mark when it is done, its name, and what is in it. */
function Step({ icon, title, done, extra, children }: { icon: LucideIcon | 'mako'; title: string; done: boolean; extra?: string; children?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessible accessibilityLabel={`${title}. ${extra ?? ''} ${done ? 'Done' : 'To do'}`}>
        <View style={{ width: 30, height: 30, borderRadius: 15, overflow: 'hidden', alignItems: 'center', justifyContent: icon === 'mako' && !done ? 'flex-start' : 'center', backgroundColor: done ? colors.goodTint : colors.surface2 }}>{done ? <Icon as={Check} size={16} color={colors.good} strokeWidth={3} /> : icon === 'mako' ? <Mako size={32} emotion="happy" still label="" /> : <Icon as={icon} size={16} color={colors.ink2} />}</View>
        <Text variant="callout" weight="bold" style={{ flex: 1, color: colors.ink }}>
          {title}
        </Text>
        {extra && (
          <Text variant="footnote" weight="semiBold" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {extra}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

function Trouble({ text }: { text: string }) {
  const colors = useColors();
  return (
    <View accessibilityRole="alert" style={{ borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 14, paddingVertical: 10 }}>
      <Text variant="subhead" style={{ color: colors.ink }}>
        {text}
      </Text>
    </View>
  );
}

// --- The solution ---------------------------------------------------------------

function Solution({ lessonId, m }: { lessonId: string; m: Mistake }) {
  const [shown, setShown] = useState(false);
  const q = useMistakeSolution(lessonId, m.item, shown);
  return (
    <Step icon={Lightbulb} title="See the solution" done={m.solution_opened}>
      {shown && q.data ? <SolutionBody s={q.data} /> : shown && q.isFetching ? <Skeleton height={90} radius={12} /> : null}
      {shown && q.isError && !q.isFetching && <Trouble text={describeError(q.error)} />}
      {(!shown || (q.isError && !q.isFetching)) && <Button label={q.isError ? 'Try again' : m.solution_opened ? 'See it again' : 'See the solution'} variant={look(!m.solution_opened)} onPress={() => (shown ? void q.refetch() : setShown(true))} style={{ alignSelf: 'flex-start' }} />}
      {shown && q.data && <Button label="Hide the solution" variant="plain" onPress={() => setShown(false)} style={{ alignSelf: 'flex-start' }} />}
    </Step>
  );
}

function SolutionBody({ s }: { s: MistakeSolution }) {
  const colors = useColors();
  const [more, setMore] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <AnswerBox>
        <AnswerOf answer={s.item.answer} corrected={s.item.answer_corrected} figure={s.item.answer_figure ? s.figures[s.item.answer_figure] : null} />
      </AnswerBox>
      {s.worked.length > 0 &&
        (more ? (
          s.worked.map((w) => <Worked key={w.item.id} w={w} s={s} />)
        ) : (
          <View style={{ gap: 8 }}>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              The lesson does {s.worked.length === 1 ? 'one' : s.worked.length} like this step by step.
            </Text>
            <Button label="Show the steps" variant="tonal" onPress={() => setMore(true)} style={{ alignSelf: 'flex-start' }} />
          </View>
        ))}
    </View>
  );
}

type WorkedItem = MistakeSolution['worked'][number];

/** An exercise of the same kind from the lesson: a worked example line by line, or a "your turn" one with its hint and solution. */
function Worked({ w, s }: { w: WorkedItem; s: MistakeSolution }) {
  const colors = useColors();
  const lines = Array.isArray(w.solution) ? (w.solution as (ExampleLine | SolutionLine)[]) : [];
  return (
    <BlockCard
      tone="info"
      tag={w.kind === 'example' ? 'Worked example' : 'From the lesson'}
      source={
        <Text variant="footnote" style={{ color: colors.ink2, flexShrink: 1 }}>
          page {w.item.page}, exercise {w.item.number}
        </Text>
      }>
      <Problem it={w.item} figures={s.figures} />
      {w.hint ? <Rich text={w.hint} size={15} color={colors.ink2} /> : null}
      {lines.length > 0 && <Lines lines={lines} shown={lines.length} numbered={w.kind === 'example'} />}
      <AnswerBox>
        <AnswerOf answer={w.item.answer} corrected={w.item.answer_corrected} figure={w.item.answer_figure ? s.figures[w.item.answer_figure] : null} />
      </AnswerBox>
    </BlockCard>
  );
}

// --- Mako -------------------------------------------------------------------------

/** "tomorrow", or the day, for when Mako is back. */
function backWhen(iso: string, now: number): string {
  const day = schoolDate(Date.parse(iso));
  const today = schoolDate(now);
  return day === today ? 'later today' : day === addDays(today, 1) ? 'tomorrow' : `on ${formatDate(day)}`;
}

function MakoStep({ lessonId, m, next, until }: { lessonId: string; m: Mistake; next: boolean; /** The day's messages are used up: when he answers again. */ until: string | null }) {
  const colors = useColors();
  const now = useNow();
  const { answer, asking, error, ask } = useMakoOnMistake(lessonId, m.item);
  const gate = useAiGate();
  const [hidden, setHidden] = useState(false);
  const code = error instanceof ApiError ? error.code : null;
  const nextAt = until ?? (code === 'tutor_limit' ? extrasOf(error).next_at : undefined);
  // What he already said still opens.
  const resting = !m.explained && (nextAt ? Date.parse(nextAt) > now : code === 'tutor_limit');
  const text = answer?.explanation ?? null;
  const couldnt = !text && m.asked && !m.explained;
  return (
    <Step icon="mako" title="Go over it with Mako" done={m.explained || m.asked}>
      {asking ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessible accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={colors.accent} />
          <Text variant="subhead" style={{ flex: 1, color: colors.ink2 }}>
            Mako is looking at your answer. It can take a minute. You can go on: his words will be here.
          </Text>
        </View>
      ) : text && !hidden ? (
        <>
          <View style={{ borderRadius: 14, borderTopLeftRadius: 4, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 12 }}>
            <RichContent text={text} images={{}} fontSize={15} />
          </View>
          <Text variant="caption" style={{ color: colors.ink3 }}>
            Mako is an AI and can make mistakes.
          </Text>
          {answer?.thread_id && <ReportAnswer answer={{ thread_id: answer.thread_id }} />}
        </>
      ) : couldnt ? (
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          Mako couldn’t answer this time. That’s fine: the solution is enough for this one.
        </Text>
      ) : resting ? (
        <Trouble text={`You’ve asked Mako a lot today. He can go over this one ${nextAt ? backWhen(nextAt, now) : 'tomorrow'}. The rest you can do now.`} />
      ) : error && code !== 'tutor_limit' ? (
        <Trouble text={code === 'timeout' ? 'Mako is taking longer than usual. Ask again in a minute: what he writes is kept.' : describeError(error)} />
      ) : null}
      {!asking && !resting && (!text || hidden) && <Button label={hidden || m.explained ? 'See what he said' : couldnt ? 'Ask him again' : 'Ask Mako'} variant={m.explained || m.asked ? 'plain' : look(next)} onPress={() => (hidden ? setHidden(false) : gate.before(ask, true))} style={{ alignSelf: 'flex-start' }} />}
      {!asking && text && !hidden && <Button label="Hide" variant="plain" onPress={() => setHidden(true)} style={{ alignSelf: 'flex-start' }} />}
      {gate.sheet}
    </Step>
  );
}

// --- Similar problems ----------------------------------------------------------------

function Similar({ lessonId, m, next }: { lessonId: string; m: Mistake; next: boolean }) {
  const colors = useColors();
  const similar = useNextSimilar(lessonId);
  const enough = m.similar_right >= m.similar_needed;
  return (
    <Step icon={Repeat} title={`${m.similar_needed === 3 ? 'Three' : m.similar_needed} similar problems`} done={enough || m.exhausted} extra={`${Math.min(m.similar_right, m.similar_needed)} of ${m.similar_needed} right`}>
      <Pips right={m.similar_right} needed={m.similar_needed} />
      {enough ? null : m.exhausted ? (
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {ENOUGH}
        </Text>
      ) : (
        <>
          {similar.other && <FinishOther id={similar.other} />}
          {similar.error && <Trouble text={similar.error} />}
          <Button label={m.attempt_id ? 'Go on with the problem' : m.similar_tried > 0 ? 'Next problem' : 'Start'} variant={look(next)} onPress={() => similar.go(m.item)} loading={similar.pending} style={{ alignSelf: 'flex-start' }} />
        </>
      )}
    </Step>
  );
}

/** Three short bars, filled as the similar problems come right. */
export function Pips({ right, needed }: { right: number; needed: number }) {
  const colors = useColors();
  return (
    <View aria-hidden style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: needed }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < right ? colors.fillGood : colors.track }} />
      ))}
    </View>
  );
}

/** After a similar problem, under its answer: how many are right, and the next one or the way back. */
export function SimilarAfter({ m, right, loading }: { m: Mistake | undefined; right: boolean; loading: boolean }) {
  const colors = useColors();
  if (loading) return <Skeleton height={64} radius={12} />;
  if (!m) return null;
  const enough = m.similar_right >= m.similar_needed;
  const line = enough ? `${m.similar_needed} of ${m.similar_needed} right. ${m.done ? 'That’s this mistake put right.' : 'What is left for this mistake is on its page.'}` : m.exhausted ? ENOUGH : right ? `${m.similar_right} of ${m.similar_needed} right. ${m.similar_needed - m.similar_right === 1 ? 'One more.' : 'Keep going.'}` : 'That happens. Try one more like it.';
  return (
    <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12, gap: 10 }} accessibilityLiveRegion="polite">
      <Pips right={m.similar_right} needed={m.similar_needed} />
      <Text variant="subhead" style={{ color: colors.ink }}>
        {line}
      </Text>
    </View>
  );
}

