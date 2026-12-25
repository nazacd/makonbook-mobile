import { Check, ChevronsDown, Lightbulb, ListOrdered, PencilLine, X } from 'lucide-react-native';
import { createContext, use, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { checkTry, isMarkerDown, useReveal, type Block, type ExampleLine, type FoundationItem, type LessonDetail, type SolutionLine, type TryResult } from '@/lib/api/foundation';
import { inlineOnly } from '@/lib/lesson/tex';
import type { TexJob } from '@/lib/tex/engine';

import { AnswerInput, blankParts, fieldsOf, filled, isSelfItem, MarkNote } from './AnswerInput';
import { SvgFigure } from './Figure';
import { Chain, chainJobs, Paras, parasJobs, Rich, richJobs } from './Math';

// The blocks of a lesson's step (the web's components/lesson/Blocks.tsx; the
// curriculum's docs/lesson-format.md): text, list, rule, figure, example, try
// and mistake. A block of a type this app doesn't know draws nothing, so new
// content never needs a release. Worked examples show their lines one at a
// time ("Next line", "Show all"); "your turn" help is asked for one exercise
// at a time, and its answer is checked on the server as often as the student
// likes; a mistake says Wrong and Right in words and icons, never colour
// alone.

type LessonCtx = { d: LessonDetail; lessonId: string };

const Ctx = createContext<LessonCtx | null>(null);

export function LessonProvider({ value, children }: { value: LessonCtx; children: ReactNode }) {
  return <Ctx value={value}>{children}</Ctx>;
}

export function useLessonCtx(): LessonCtx {
  const ctx = use(Ctx);
  if (!ctx) throw new Error('useLessonCtx outside LessonProvider');
  return ctx;
}

/** A step's blocks grouped as they are drawn: figures that follow each other make one group (side by side on wide screens). */
export type BlockGroup = { kind: 'block'; b: Block } | { kind: 'figures'; figures: Extract<Block, { type: 'figure' }>[] };

export function groupBlocks(blocks: Block[]): BlockGroup[] {
  const out: BlockGroup[] = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (b.type === 'figure' && last?.kind === 'figures') last.figures.push(b);
    else if (b.type === 'figure') out.push({ kind: 'figures', figures: [b] });
    else out.push({ kind: 'block', b });
  }
  return out;
}

/** One group of a step: a block, or figures in a row. */
export function BlockGroupView({ g }: { g: BlockGroup }) {
  const { width } = useWindowDimensions();
  if (g.kind === 'block') return <BlockView b={g.b} />;
  if (g.figures.length === 1) return <FigureBlock b={g.figures[0]!} />;
  const wide = width >= 600;
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>
      {g.figures.map((f, i) => (
        <View key={i} style={wide ? { flex: 1 } : undefined}>
          <FigureBlock b={f} />
        </View>
      ))}
    </View>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case 'text':
      return <Paras body={b.body} />;
    case 'list':
      return <ListBlock b={b} />;
    case 'rule':
      return <RuleBlock b={b} />;
    case 'figure':
      return <FigureBlock b={b} />;
    case 'example':
      return <ExampleBlock b={b} />;
    case 'try':
      return <TryBlock b={b} />;
    case 'mistake':
      return <MistakeBlock b={b} />;
    default:
      return null;
  }
}

function ListBlock({ b }: { b: Extract<Block, { type: 'list' }> }) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      {b.title ? <Rich text={b.title} bold /> : null}
      {b.items.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          {b.style === 'steps' ? (
            <View style={{ width: 24, height: 24, borderRadius: 12, marginTop: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
              <Text variant="caption" weight="extraBold" style={{ color: colors.accent }}>
                {i + 1}
              </Text>
            </View>
          ) : (
            <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 9, marginHorizontal: 4, backgroundColor: colors.primary }} />
          )}
          <View style={{ flex: 1 }}>
            <Rich text={x} />
          </View>
        </View>
      ))}
    </View>
  );
}

function RuleBlock({ b }: { b: Extract<Block, { type: 'rule' }> }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 16, borderLeftWidth: 4, borderLeftColor: colors.primary, backgroundColor: colors.accentTint, paddingHorizontal: 16, paddingVertical: 14, gap: 6 }}>
      <Text variant="micro" style={{ color: colors.accent }}>
        Rule
      </Text>
      <Rich text={b.title} size={18} bold />
      {b.formula ? <Paras body={[b.formula]} /> : null}
      <Paras body={b.body} />
    </View>
  );
}

function FigureBlock({ b }: { b: Extract<Block, { type: 'figure' }> }) {
  const colors = useColors();
  const { d } = useLessonCtx();
  return (
    <View style={{ gap: 8 }}>
      <SvgFigure svg={d.figures[b.src]} alt={b.alt} />
      {b.caption ? <Rich text={b.caption} size={14} color={colors.ink2} /> : null}
    </View>
  );
}

/** Where an exercise is in the books: "Book 2, page 12, exercise 7". */
export function sourceOf(it: FoundationItem | undefined, d: { sets: LessonDetail['sets'] }): string {
  if (!it) return '';
  const book = d.sets[it.set]?.book;
  return `${book ? `${book}, ` : ''}page ${it.page}, exercise ${it.number}`;
}

/** An exercise as printed: its set's instruction, then the problem (words, maths, figure). */
export function Task({ id }: { id: string }) {
  const colors = useColors();
  const { d } = useLessonCtx();
  const it = d.items[id];
  if (!it) return null;
  const set = d.sets[it.set];
  return (
    <View style={{ borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 12, gap: 6 }}>
      {set ? <Rich text={set.instruction} size={14} color={colors.ink2} /> : null}
      <Problem it={it} />
    </View>
  );
}

/** An exercise's words, maths and figure. Outside a lesson (a practice run), pass the figures it came with. */
export function Problem({ it, figures, color }: { it: FoundationItem; figures?: Record<string, string>; color?: string }) {
  const ctx = use(Ctx);
  const figs = figures ?? ctx?.d.figures ?? {};
  return (
    <View style={{ gap: 6 }}>
      {it.text ? <Rich text={it.text} color={color} /> : null}
      {it.problem ? <Rich text={it.problem} big size={17} color={color} /> : null}
      {it.figure ? <SvgFigure svg={figs[it.figure]} alt="The exercise's figure" /> : null}
    </View>
  );
}

/** A worked line's or a mistake's maths: one formula in pieces, or text. */
function MathLine({ src, color }: { src: string; color?: string }) {
  const tex = inlineOnly(src);
  return tex != null ? <Chain tex={tex} color={color} /> : <Rich text={src} color={color} />;
}

/** The answer of an exercise: the book's (or the corrected one), or its figure. */
export function AnswerOf({ answer, corrected, figure }: { answer: string | undefined; corrected?: string; figure?: string | null }) {
  const shown = corrected || answer;
  return (
    <View style={{ gap: 6 }}>
      {shown ? <Rich text={shown} big size={17} /> : null}
      {figure ? <SvgFigure svg={figure} alt="The answer's figure" /> : null}
    </View>
  );
}

export function AnswerBox({ children, label = 'Answer' }: { children: ReactNode; label?: string }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon as={Check} size={13} color={colors.good} strokeWidth={3} />
        <Text variant="micro" style={{ color: colors.good }}>
          {label}
        </Text>
      </View>
      {children}
    </View>
  );
}

export function BlockCard({ tone, tag, source, children }: { tone: 'info' | 'watch' | 'bad'; tag: string; source?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const edge = { info: colors.info, watch: colors.watch, bad: colors.bad }[tone];
  const head = { info: colors.infoTint, watch: colors.watchTint, bad: colors.badTint }[tone];
  return (
    <View style={{ overflow: 'hidden', borderRadius: 16, borderWidth: 1.5, borderColor: edge + '59', backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: head }}>
        <View style={{ borderRadius: 999, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Text variant="caption" weight="bold" style={{ color: edge }}>
            {tag}
          </Text>
        </View>
        {source}
      </View>
      <View style={{ padding: 14, gap: 12 }}>{children}</View>
    </View>
  );
}

/** Worked lines: numbered; a side calculation set apart; a label where a part of a two-part exercise starts. */
export function Lines({ lines, shown, numbered = true }: { lines: (ExampleLine | SolutionLine)[]; shown: number; numbered?: boolean }) {
  const colors = useColors();
  const parts = lines.some((l) => ((l as ExampleLine).part ?? 1) > 1);
  return (
    <View style={{ gap: 12 }} accessibilityLiveRegion="polite">
      {lines.slice(0, shown).map((l, i) => {
        const line = l as ExampleLine;
        const part = line.part ?? 1;
        const startsPart = parts && (i === 0 || ((lines[i - 1] as ExampleLine).part ?? 1) !== part);
        return (
          <View key={i} style={{ gap: 6 }}>
            {startsPart && (
              <Text variant="micro" style={{ color: colors.accent }}>
                Part {part}
              </Text>
            )}
            <View style={[{ flexDirection: 'row', gap: 10 }, line.side ? { borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 8 } : null]}>
              {numbered && (
                <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.infoTint }}>
                  <Text variant="caption" weight="extraBold" style={{ color: colors.info }}>
                    {i + 1}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                {line.side && (
                  <Text variant="micro" style={{ color: colors.ink3 }}>
                    On the side
                  </Text>
                )}
                {line.do ? <Rich text={line.do} size={15} bold /> : null}
                {l.math ? <MathLine src={l.math} /> : null}
                {l.why ? <Rich text={l.why} size={14} color={colors.ink2} /> : null}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ExampleBlock({ b }: { b: Extract<Block, { type: 'example' }> }) {
  const colors = useColors();
  const { d } = useLessonCtx();
  const it = d.items[b.item];
  const [shown, setShown] = useState(Math.min(1, b.lines.length));
  if (!it) return null;
  const all = shown >= b.lines.length;
  return (
    <BlockCard
      tone="info"
      tag="Worked example"
      source={
        <Text variant="footnote" style={{ color: colors.ink2, flexShrink: 1 }}>
          {sourceOf(it, d)}
        </Text>
      }>
      <Task id={b.item} />
      <Lines lines={b.lines} shown={shown} />
      {!all ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8 }}>
          <Button label="Next line" icon={ListOrdered} onPress={() => setShown((n) => n + 1)} />
          <Button label="Show all" icon={ChevronsDown} variant="plain" onPress={() => setShown(b.lines.length)} />
          <Text variant="footnote" style={{ color: colors.ink3 }}>
            {shown} of {b.lines.length} lines
          </Text>
        </View>
      ) : (
        <>
          <AnswerBox>
            <AnswerOf answer={it.answer} corrected={it.answer_corrected} figure={it.answer_figure ? d.figures[it.answer_figure] : null} />
          </AnswerBox>
          {b.check ? (
            <View style={{ borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 10, gap: 4 }}>
              <Text variant="micro" style={{ color: colors.ink2 }}>
                Check
              </Text>
              <Rich text={b.check} size={15} />
            </View>
          ) : null}
        </>
      )}
    </BlockCard>
  );
}

function TryBlock({ b }: { b: Extract<Block, { type: 'try' }> }) {
  const colors = useColors();
  return (
    <BlockCard
      tone="watch"
      tag="Your turn"
      source={
        <Text variant="footnote" style={{ color: colors.ink2, flexShrink: 1 }}>
          Do these yourself. Open the hint only if you are stuck.
        </Text>
      }>
      {b.items.map((x, i) => (
        <View key={x.item} style={i > 0 ? { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 } : undefined}>
          <TryItem id={x.item} />
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ marginTop: 1 }}>
          <Icon as={PencilLine} size={14} color={colors.ink3} />
        </View>
        <Text variant="footnote" style={{ flex: 1, color: colors.ink3 }}>
          Work on paper, then type your answer and press Check. Nothing here counts: try as many times as you like.
        </Text>
      </View>
    </BlockCard>
  );
}

function HelpToggle({ on, icon, tone, labelOn, labelOff, onPress }: { on: boolean; icon: typeof Check; tone: 'watch' | 'good'; labelOn: string; labelOff: string; onPress: () => void }) {
  const colors = useColors();
  const c = tone === 'watch' ? { edge: colors.watch, tint: colors.watchTint } : { edge: colors.good, tint: colors.goodTint };
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: on }}
      accessibilityLabel={on ? labelOn : labelOff}
      style={({ pressed }) => ({ height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: on ? c.edge : colors.lineStrong, backgroundColor: on ? c.tint : pressed ? colors.surface2 : colors.surface })}>
      <Icon as={icon} size={15} color={c.edge} />
      <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
        {on ? labelOn : labelOff}
      </Text>
    </Pressable>
  );
}

function TryItem({ id }: { id: string }) {
  const colors = useColors();
  const { d, lessonId } = useLessonCtx();
  const it = d.items[id];
  const [open, setOpen] = useState({ hint: false, solution: false });
  const reveal = useReveal(lessonId, id, open.hint || open.solution);
  if (!it) return null;
  const help = reveal.data ? { hint: reveal.data.hint, solution: reveal.data.solution, answer: reveal.data.answer, corrected: reveal.data.answer_corrected, figure: reveal.data.answer_figure_svg } : null;
  const toggle = (k: 'hint' | 'solution') => setOpen((o) => ({ ...o, [k]: !o[k] }));
  return (
    <View style={{ gap: 10 }}>
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        {sourceOf(it, d)}
      </Text>
      <Task id={id} />
      <TryAnswer lessonId={lessonId} it={it} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <HelpToggle on={open.hint} icon={Lightbulb} tone="watch" labelOn="Hide the hint" labelOff="Hint" onPress={() => toggle('hint')} />
        <HelpToggle on={open.solution} icon={Check} tone="good" labelOn="Hide the solution" labelOff="Show the solution" onPress={() => toggle('solution')} />
      </View>
      {(open.hint || open.solution) && !help && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {reveal.isError ? (
            <>
              <Text variant="subhead" style={{ flex: 1, color: colors.ink2 }}>
                {describeError(reveal.error)}
              </Text>
              <Button label="Try again" variant="plain" onPress={() => void reveal.refetch()} />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.accent} />
              <Text variant="subhead" style={{ color: colors.ink2 }}>
                Opening…
              </Text>
            </>
          )}
        </View>
      )}
      {help && open.hint && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 14, paddingVertical: 10 }}>
          <View style={{ marginTop: 3 }} accessible accessibilityLabel="Hint">
            <Icon as={Lightbulb} size={16} color={colors.watch} />
          </View>
          <View style={{ flex: 1 }}>
            {help.hint ? (
              <Rich text={help.hint} size={15} />
            ) : (
              <Text variant="subhead" style={{ color: colors.ink }}>
                No hint for this one. Try the first move on paper, then look at the solution.
              </Text>
            )}
          </View>
        </View>
      )}
      {help && open.solution && (
        <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 12, gap: 12 }}>
          <Text variant="micro" style={{ color: colors.ink2 }}>
            Solution
          </Text>
          {help.solution.length > 0 ? <Lines lines={help.solution} shown={help.solution.length} numbered={false} /> : null}
          <AnswerBox>
            <AnswerOf answer={help.answer} corrected={help.corrected} figure={help.figure} />
          </AnswerBox>
        </View>
      )}
    </View>
  );
}

/** What a failed check or start says: the marker down in its own words. */
export const checkError = (e: unknown) => (isMarkerDown(e) ? 'Checking is not available right now. Try again in a minute.' : describeError(e));

/**
 * "Your turn": the answer field and Check, as many times as the student
 * likes; nothing counts. A drawing or an explanation is compared with the
 * solution instead.
 */
function TryAnswer({ lessonId, it }: { lessonId: string; it: FoundationItem }) {
  const colors = useColors();
  const fields = fieldsOf(it);
  const [parts, setParts] = useState(() => blankParts(it));
  const [mark, setMark] = useState<TryResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (fields.length === 0) return null;
  if (isSelfItem(it))
    return (
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        Do this one on paper, then compare it with the solution.
      </Text>
    );
  const check = async () => {
    if (!filled(parts) || checking) return;
    setChecking(true);
    setError(null);
    try {
      setMark(await checkTry(lessonId, it.id, parts));
    } catch (e) {
      setError(e);
    } finally {
      setChecking(false);
    }
  };
  return (
    <View style={{ gap: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 12 }}>
      <AnswerInput parts={fields} form={it.form} choices={it.choices} value={parts} onChange={setParts} onEnter={() => void check()} name={`Your answer to exercise ${it.number}`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
        <Button label="Check" icon={Check} onPress={() => void check()} loading={checking} disabled={!filled(parts)} />
        {!filled(parts) && (
          <Text variant="footnote" style={{ flex: 1, color: colors.ink3 }}>
            {fields.length > 1 ? 'Fill in both fields to check.' : 'Type an answer to check it.'}
          </Text>
        )}
      </View>
      {error ? (
        <View accessibilityRole="alert" style={{ borderRadius: 12, backgroundColor: colors.watchTint, paddingHorizontal: 14, paddingVertical: 10 }}>
          <Text variant="subhead" style={{ color: colors.ink }}>
            {checkError(error)}
          </Text>
        </View>
      ) : null}
      {mark && !error ? <MarkNote result={mark.result} marks={mark.parts} parts={fields} mode="try" /> : null}
    </View>
  );
}

function MistakeBlock({ b }: { b: Extract<Block, { type: 'mistake' }> }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const stack = width < 600 || Math.max(b.wrong.length, b.right.length) > 44;
  const box = (good: boolean, src: string) => (
    <View style={{ flex: stack ? undefined : 1, borderRadius: 12, borderWidth: 1, borderColor: (good ? colors.good : colors.bad) + '4d', backgroundColor: good ? colors.goodTint : colors.badTint, paddingHorizontal: 14, paddingVertical: 8, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon as={good ? Check : X} size={14} color={good ? colors.good : colors.bad} strokeWidth={3} />
        <Text variant="micro" style={{ color: good ? colors.good : colors.bad }}>
          {good ? 'Right' : 'Wrong'}
        </Text>
      </View>
      <MathLine src={src} />
    </View>
  );
  return (
    <BlockCard tone="bad" tag="Common mistake" source={<Rich text={b.title} size={14} bold />}>
      {b.from ? (
        <View style={{ borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 8, gap: 4 }}>
          <Text variant="micro" style={{ color: colors.ink2 }}>
            The line before
          </Text>
          <MathLine src={b.from} />
        </View>
      ) : null}
      <View style={{ flexDirection: stack ? 'column' : 'row', gap: 10 }}>
        {box(false, b.wrong)}
        {box(true, b.right)}
      </View>
      <Rich text={b.why} size={15} color={colors.ink2} />
    </BlockCard>
  );
}

// --- What a step will draw, as jobs for the cache ------------------------------

function mathLineJobs(src: string | undefined): TexJob[] {
  if (!src) return [];
  const tex = inlineOnly(src);
  return tex != null ? chainJobs(tex) : richJobs(src);
}

function itemJobs(d: LessonDetail, id: string, withAnswer: boolean): TexJob[] {
  const it = d.items[id];
  if (!it) return [];
  const set = d.sets[it.set];
  return [...richJobs(set?.instruction), ...richJobs(it.text), ...richJobs(it.problem, true), ...(withAnswer ? richJobs(it.answer_corrected || it.answer, true) : [])];
}

/** Every formula a block draws (an example's lines all, as they will be shown). */
export function blockJobs(d: LessonDetail, b: Block): TexJob[] {
  switch (b.type) {
    case 'text':
      return parasJobs(b.body);
    case 'list':
      return [...richJobs(b.title), ...b.items.flatMap((x) => richJobs(x))];
    case 'rule':
      return [...richJobs(b.title), ...parasJobs(b.formula ? [b.formula] : []), ...parasJobs(b.body)];
    case 'figure':
      return richJobs(b.caption);
    case 'example':
      return [...itemJobs(d, b.item, true), ...b.lines.flatMap((l) => [...richJobs(l.do), ...mathLineJobs(l.math), ...richJobs(l.why)]), ...richJobs(b.check)];
    case 'try':
      return b.items.flatMap((x) => itemJobs(d, x.item, false));
    case 'mistake':
      return [...richJobs(b.title), ...mathLineJobs(b.from), ...mathLineJobs(b.wrong), ...mathLineJobs(b.right), ...richJobs(b.why)];
    default:
      return [];
  }
}

/** A group's formulas. */
export function groupJobs(d: LessonDetail, g: BlockGroup): TexJob[] {
  return g.kind === 'block' ? blockJobs(d, g.b) : g.figures.flatMap((f) => blockJobs(d, f));
}
