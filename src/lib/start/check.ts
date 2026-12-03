import { getPlacementQuestions } from '@/data/placement';
import type { Level } from '@/lib/api/roadmaps';
import { isAnswerCorrect } from '@/lib/gradeAnswer';
import { computeTierPercentages, estimateLevel } from '@/lib/scoring';
import type { DisplayLevel, PlacementSubject, Question, QuestionLevel } from '@/lib/types';

import type { Placement } from './draft';

// The quick check of the first run: ten questions in five minutes, five from
// each of the Level Check's banks, answered one at a time with the reason
// shown at once. It is a first guess, not the Level Check: the same staircase
// (`lib/scoring.ts`) over five questions a subject, so it leans the same way,
// towards the fundamentals, and without a hard question it never says Advanced.

export const CHECK_MINUTES = 5;
const PER_SUBJECT = 5;

/** How hard to start: chosen by the person, preset from their score. */
export type Dial = 'easy' | 'middle' | 'hard';
const MIX: Record<Dial, Record<QuestionLevel, number>> = {
  easy: { easy: 3, medium: 2, hard: 0 },
  middle: { easy: 2, medium: 2, hard: 1 },
  hard: { easy: 1, medium: 2, hard: 2 },
};

export type CheckItem = { subject: PlacementSubject; id: number };
export type Check = {
  dial: Dial;
  items: CheckItem[];
  /** By `key(item)`: a choice's letter, or what was typed. */
  answers: Record<string, string>;
  startedAt: number;
  /** Finished: every question answered, or the time ran out. */
  done: boolean;
};

export const key = (item: CheckItem) => `${item.subject}:${item.id}`;

export const dialFor = (total: number | null): Dial => (total == null ? 'middle' : total < 1000 ? 'easy' : total < 1250 ? 'middle' : 'hard');

// Short enough to read in half a minute on a phone, and no picture.
const quick = (q: Question) => !q.content.image && (q.content.text ?? '').length <= 320 && q.question.length <= 160;

function shuffled<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const ORDER: QuestionLevel[] = ['easy', 'medium', 'hard'];

/** Ten questions for a dial: English and Math in turn, each subject from easy to hard. */
export function pick(dial: Dial, random: () => number = Math.random): CheckItem[] {
  const of = (subject: PlacementSubject) => {
    const pool = getPlacementQuestions(subject).filter(quick);
    return ORDER.flatMap((level) => shuffled(pool.filter((q) => q.level === level), random).slice(0, MIX[dial][level])).map((q) => ({ subject, id: q.id }));
  };
  const english = of('english');
  const math = of('math');
  return Array.from({ length: PER_SUBJECT }, (_, i) => [english[i], math[i]]).flat().filter((x): x is CheckItem => !!x);
}

export function questionOf(item: CheckItem): Question | undefined {
  return getPlacementQuestions(item.subject).find((q) => q.id === item.id);
}

export const isRight = (item: CheckItem, answer: string | undefined) => {
  const q = questionOf(item);
  return !!q && isAnswerCorrect(q, answer);
};

const SLUG: Record<DisplayLevel, Level> = { Foundation: 'foundation', 'Pre-SAT': 'pre-sat', Advanced: 'advanced' };

export type CheckResult = {
  right: number;
  total: number;
  subjects: Record<PlacementSubject, { right: number; total: number; level: DisplayLevel }>;
  placement: Placement;
};

export function resultOf(check: Check): CheckResult {
  const of = (subject: PlacementSubject) => {
    const items = check.items.filter((i) => i.subject === subject);
    const questions = items.map(questionOf).filter((q): q is Question => !!q);
    const answers = Object.fromEntries(items.map((i) => [i.id, check.answers[key(i)] ?? '']));
    return { right: items.filter((i) => isRight(i, check.answers[key(i)])).length, total: items.length, level: estimateLevel(computeTierPercentages(questions, answers)) };
  };
  const math = of('math');
  const english = of('english');
  return { right: math.right + english.right, total: math.total + english.total, subjects: { math, english }, placement: { math: SLUG[math.level], english: SLUG[english.level] } };
}
