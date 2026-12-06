import { isAnswerCorrect } from './gradeAnswer';
import type { DisplayLevel, PlacementResults, Question, QuestionLevel, QuestionOutcome, SessionAnswers } from './types';

/**
 * Per-tier mastery thresholds for the staircase level-estimation algorithm.
 * The bar drops as difficulty rises. Kept in one named constant so they're
 * trivial to retune against real placement outcomes.
 */
export const MASTERY_THRESHOLDS: Record<QuestionLevel, number> = {
  easy: 0.75,
  medium: 0.6,
  hard: 0.4,
};

/**
 * What a right answer is worth in the estimated score: a hard question counts
 * three times an easy one.
 */
export const TIER_WEIGHT: Record<QuestionLevel, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

/**
 * The scores a level may show, on a section's 200–800. The bars are the ones
 * a roadmap is built with from a SAT score (below 500 Foundation, 500–699
 * Pre-SAT, 700 and up Advanced: lib/start/draft.ts and the API), so the number
 * beside a level never argues with the level.
 */
export const LEVEL_SCORE_BAND: Record<DisplayLevel, [number, number]> = {
  Foundation: [200, 490],
  'Pre-SAT': [500, 690],
  Advanced: [700, 800],
};

export type TierTotals = Record<QuestionLevel, { correct: number; total: number }>;

const TIERS: QuestionLevel[] = ['easy', 'medium', 'hard'];

export function tierTotals(questions: Question[], answers: SessionAnswers): TierTotals {
  const totals: TierTotals = {
    easy: { correct: 0, total: 0 },
    medium: { correct: 0, total: 0 },
    hard: { correct: 0, total: 0 },
  };

  for (const question of questions) {
    const tier = totals[question.level];
    tier.total += 1;
    if (isAnswerCorrect(question, answers[question.id])) {
      tier.correct += 1;
    }
  }

  return totals;
}

export function computeTierPercentages(
  questions: Question[],
  answers: SessionAnswers
): Record<QuestionLevel, number> {
  return tierPercentages(tierTotals(questions, answers));
}

function tierPercentages(totals: TierTotals): Record<QuestionLevel, number> {
  return {
    easy: totals.easy.total === 0 ? 0 : totals.easy.correct / totals.easy.total,
    medium: totals.medium.total === 0 ? 0 : totals.medium.correct / totals.medium.total,
    hard: totals.hard.total === 0 ? 0 : totals.hard.correct / totals.hard.total,
  };
}

/**
 * Staircase / mastery-threshold placement. Deliberately biased toward
 * fundamentals: a student shaky on `easy` but strong on `hard` still lands
 * at Foundation. Not a bug — see spec's "Level-estimation algorithm" section.
 * Advanced also requires some evidence on `hard`, not just `easy`/`medium`.
 */
export function estimateLevel(pct: Record<QuestionLevel, number>): DisplayLevel {
  if (pct.easy < MASTERY_THRESHOLDS.easy) return 'Foundation';
  if (pct.medium < MASTERY_THRESHOLDS.medium) return 'Pre-SAT';
  if (pct.hard < MASTERY_THRESHOLDS.hard) return 'Pre-SAT';
  return 'Advanced';
}

/**
 * An estimated section score (200–800, in tens) for the result screen. Not an
 * SAT score: the test has no scale of its own, so this reads the same answers
 * the level is read from.
 *
 * `share` is the weighted part answered right (TIER_WEIGHT). Two marks on that
 * line come from the mastery bars and the bank's own make-up, so retuning
 * either keeps this in step:
 *   - `allBars`: every bar met exactly, which is where Advanced begins (700);
 *   - `door`: half-way between "only the easy bar met" and `allBars`, where
 *     Pre-SAT begins (500).
 * Between the marks the score rises evenly: 200→500, 500→700, 700→800. The
 * staircase and the weighted share can disagree at the edges (strong on hard
 * questions, shaky on easy ones), so the result is held inside the level's
 * own band. One more right answer never lowers it.
 */
export function estimateScore(totals: TierTotals, level: DisplayLevel): number {
  const [lowest, highest] = LEVEL_SCORE_BAND[level];
  const size = TIERS.reduce((sum, t) => sum + TIER_WEIGHT[t] * totals[t].total, 0);
  if (size === 0) return lowest;

  const share = TIERS.reduce((sum, t) => sum + TIER_WEIGHT[t] * totals[t].correct, 0) / size;
  const onlyEasy = (TIER_WEIGHT.easy * MASTERY_THRESHOLDS.easy * totals.easy.total) / size;
  const allBars = TIERS.reduce((sum, t) => sum + TIER_WEIGHT[t] * MASTERY_THRESHOLDS[t] * totals[t].total, 0) / size;
  const door = (onlyEasy + allBars) / 2;

  let raw: number;
  if (door <= 0 || allBars >= 1 || allBars <= door) {
    // A bank with a tier missing: no marks to stand on, a plain line instead.
    raw = 200 + 600 * share;
  } else if (share <= door) {
    raw = 200 + (300 * share) / door;
  } else if (share <= allBars) {
    raw = 500 + (200 * (share - door)) / (allBars - door);
  } else {
    raw = 700 + (100 * (share - allBars)) / (1 - allBars);
  }

  return Math.min(highest, Math.max(lowest, Math.round(raw / 10) * 10));
}

export function computeResults(questions: Question[], answers: SessionAnswers): PlacementResults {
  const totals = tierTotals(questions, answers);
  const level = estimateLevel(tierPercentages(totals));
  const score = estimateScore(totals, level);

  const perQuestion: Record<number, QuestionOutcome> = {};
  for (const question of questions) {
    const raw = answers[question.id];
    if (raw == null || raw === '') {
      perQuestion[question.id] = 'skipped';
    } else {
      perQuestion[question.id] = isAnswerCorrect(question, raw) ? 'correct' : 'incorrect';
    }
  }

  return { level, score, perQuestion };
}
