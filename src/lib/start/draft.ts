import type { Level, Onboarding as Answers } from '@/lib/api/roadmaps';
import { satMinimum, satRange, suggestedTarget, type University } from '@/lib/api/universities';
import { LEVEL_SCORE_BAND } from '@/lib/scoring';

// The onboarding questions' answers while they are being given (the API's
// specs 22.3 and 24). On a new phone they are asked before there is an account
// and wait on the phone until one exists; a signed-in free account answers the
// same questions from Learn. `toAnswers` is what the API takes.

export type Current = { kind: 'none' } | { kind: 'total'; total: number } | { kind: 'sections'; math: number; rw: number };

export type Draft = {
  /** The dream university, as the list gave it (kept whole: the questions show its name, place and scores). */
  dream: University | null;
  graduation: Answers['graduation'] | null;
  /** SAT dates they may sit; [] is "not decided", null is not answered. */
  dates: string[] | null;
  current: Current;
  /** null follows the dream university (or today's score) until it is set by hand. */
  target: { math: number; rw: number } | null;
  focus: Answers['focus'] | null;
  days: Answers['schedule']['days'];
  minutes: Answers['schedule']['minutes'];
};

export const EMPTY_DRAFT: Draft = { dream: null, graduation: null, dates: null, current: { kind: 'total', total: 1000 }, target: null, focus: null, days: ['mon', 'wed', 'fri'], minutes: 30 };

/** The questions, in the order they are asked. */
export const QUESTIONS = ['dream', 'graduation', 'dates', 'current', 'target', 'focus', 'schedule'] as const;
export type QuestionName = (typeof QUESTIONS)[number];

export const round10 = (n: number) => Math.round(n / 10) * 10;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/**
 * The level a section score starts at: below 500 Foundation, 500–699 Pre-SAT,
 * 700 and up Advanced (the API decides; this is the preview, and the Level
 * Check's estimated score keeps to the same bars: lib/scoring.ts).
 */
export const levelFor = (section: number | null): Level => (section == null || section < LEVEL_SCORE_BAND['Pre-SAT'][0] ? 'foundation' : section < LEVEL_SCORE_BAND.Advanced[0] ? 'pre-sat' : 'advanced');

/** What the answers so far work out to. */
export function derive(d: Draft) {
  const c = d.current;
  const sections = c.kind === 'sections' ? { math: c.math, rw: c.rw } : c.kind === 'total' ? { math: round10(c.total / 2), rw: c.total - round10(c.total / 2) } : null;
  const currentTotal = sections ? sections.math + sections.rw : null;
  // What the level goes by. A total counts half for each section, unrounded, as
  // the server halves it: 990 is 495 a section (Foundation), not 500 and 490.
  const levelScores = c.kind === 'sections' ? { math: c.math, rw: c.rw } : c.kind === 'total' ? { math: c.total / 2, rw: c.total / 2 } : null;
  // The target starts at the dream university's (the middle of its admitted
  // range, or its minimum); else 150 above today (or 1100). Split evenly.
  const suggested = clamp(suggestedTarget(d.dream?.sat) ?? round10((currentTotal ?? 950) + 150), 400, 1600);
  const tgt = d.target ?? { math: round10(suggested / 2), rw: suggested - round10(suggested / 2) };
  const goal = tgt.math + tgt.rw;
  const range = satRange(d.dream?.sat);
  const minimum = satMinimum(d.dream?.sat);
  const dreamName = d.dream?.short_name ?? d.dream?.name ?? '';
  const dreamNote = !d.dream
    ? null
    : range
      ? goal < range.p25
        ? `${range.p25 - goal} points below ${dreamName}’s admitted range (${range.p25}–${range.p75})`
        : goal <= range.p75
          ? `Inside ${dreamName}’s admitted range (${range.p25}–${range.p75})`
          : `Above ${dreamName}’s admitted range (${range.p25}–${range.p75})`
      : minimum != null
        ? goal >= minimum
          ? `Meets the ${minimum} ${dreamName} asks for`
          : `${minimum - goal} points below the ${minimum} ${dreamName} asks for`
        : null;
  return { sections, levelScores, currentTotal, tgt, goal, dreamName, dreamNote, followsDream: d.target == null && !!d.dream && suggestedTarget(d.dream.sat) != null };
}

/** Whether a question has an answer to go on with. */
export function answered(d: Draft, name: QuestionName): boolean {
  switch (name) {
    case 'graduation':
      return d.graduation != null;
    case 'dates':
      return d.dates != null;
    case 'focus':
      return d.focus != null;
    case 'schedule':
      return d.days.length > 0;
    default:
      return true; // the dream can wait; a score and a goal always have a value
  }
}

/** Every question answered: the roadmap can be built. */
export const complete = (d: Draft) => QUESTIONS.every((q) => answered(d, q));

/** The Level Check's level per subject (see `lib/start/levels.ts`). */
export type Placement = NonNullable<Answers['placement']>;

/** What the API takes; null while a question is unanswered. */
export function toAnswers(d: Draft, placement?: Placement | null): Answers | null {
  if (!d.graduation || !d.dates || !d.focus || d.days.length === 0) return null;
  const { tgt } = derive(d);
  return {
    graduation: d.graduation,
    sat_dates: d.dates,
    current: d.current.kind === 'none' ? null : d.current.kind === 'total' ? { total: d.current.total } : { math: d.current.math, rw: d.current.rw },
    target: { total: tgt.math + tgt.rw, math: tgt.math, rw: tgt.rw },
    focus: d.focus,
    schedule: { days: d.days, minutes: d.minutes },
    ...(d.dream ? { university_id: d.dream.id } : {}),
    // Whatever score they named: the server puts a test they sat ahead of it.
    ...(placement && (placement.math || placement.english) ? { placement } : {}),
  };
}
