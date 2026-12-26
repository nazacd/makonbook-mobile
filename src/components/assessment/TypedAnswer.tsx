import { GridInInput } from '@/components/GridInInput';
import { AnswerInput } from '@/components/lesson/AnswerInput';
import type { InputPart } from '@/lib/api/foundation';
import type { AnswerKind } from '@/lib/sets/types';

// Where a student types an answer in a set. The bank's questions take a number,
// as on the exam. A teacher's own homework may ask for more: an expression,
// several answers or an equation are typed as in the courses, with their
// maths keys and the line that shows how it is read; a word is a plain field.

const FIELD: Partial<Record<AnswerKind, { part: InputPart; help: string }>> = {
  number: { part: { kind: 'number' }, help: 'One number, like -3/4, 0.25 or 2√3.' },
  expression: { part: { kind: 'expression' }, help: 'Type it as you write it, like (x+3)(x-3) or x^2 - 9.' },
  list: { part: { kind: 'solutions' }, help: 'Separate the answers with ; like 2; -3. Keep the order if the question asks for one.' },
  equation: { part: { kind: 'line' }, help: 'Type the whole equation, like y = 2x + 3.' },
};

/** The most the server takes for an answer. */
const MOST = 100;

export function TypedAnswer({ kind, own = false, value, onChange }: { kind: AnswerKind | undefined; /** A teacher's own question. */ own?: boolean; value: string; onChange: (v: string) => void }) {
  const field = kind && (own || kind !== 'number') ? FIELD[kind] : undefined;
  if (!field) return <GridInInput value={value} onChange={onChange} words={kind === 'text'} />;
  return <AnswerInput parts={[field.part]} value={[value]} onChange={(v) => onChange(v[0] ?? '')} help={field.help} max={MOST} paper />;
}
