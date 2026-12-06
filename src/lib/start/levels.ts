import type { Level } from '@/lib/api/roadmaps';
import type { DisplayLevel, PlacementResults, PlacementSubject } from '@/lib/types';

import type { Placement } from './draft';

// The Level Check taken during the first run: what each subject's test said,
// kept on the phone until there is an account. Only the level goes to the
// server, with the onboarding answers (`placement`); it decides that subject's
// roadmap ahead of any score they named. The answers themselves stay here.

export type LevelResult = {
  level: Level;
  /** The estimated section score shown beside it (lib/scoring.ts). */
  score: number;
  right: number;
  total: number;
  /** When it was finished. */
  at: number;
};
export type Levels = Partial<Record<PlacementSubject, LevelResult>>;

const SLUG: Record<DisplayLevel, Level> = { Foundation: 'foundation', 'Pre-SAT': 'pre-sat', Advanced: 'advanced' };
const LEVELS = Object.values(SLUG);

/** A finished test as the first run keeps it. */
export function levelResult(results: PlacementResults, at: number): LevelResult {
  const outcomes = Object.values(results.perQuestion);
  return { level: SLUG[results.level], score: results.score, right: outcomes.filter((o) => o === 'correct').length, total: outcomes.length, at };
}

/** What the API takes of them: the level per subject; null when no test was taken. */
export function placementOf(levels: Levels): Placement | null {
  const placement: Placement = {};
  if (levels.math) placement.math = levels.math.level;
  if (levels.english) placement.english = levels.english.level;
  return placement.math || placement.english ? placement : null;
}

/** What the phone kept, checked: anything that isn't a result is dropped. */
export function readLevels(raw: unknown): Levels {
  const levels: Levels = {};
  if (!raw || typeof raw !== 'object') return levels;
  for (const subject of ['math', 'english'] as const) {
    const r = (raw as Record<string, unknown>)[subject] as Partial<LevelResult> | undefined;
    if (r && typeof r === 'object' && LEVELS.includes(r.level as Level) && typeof r.score === 'number' && typeof r.right === 'number' && typeof r.total === 'number' && typeof r.at === 'number') {
      levels[subject] = { level: r.level as Level, score: r.score, right: r.right, total: r.total, at: r.at };
    }
  }
  return levels;
}
