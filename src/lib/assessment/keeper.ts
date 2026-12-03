import { AppState } from 'react-native';

import { isTimeUp } from '@/lib/api/competitions';
import { saveAnswers } from '@/lib/api/roadmaps';

/**
 * What a set in progress keeps between renders, outside React: the seconds
 * spent on each question (counted while it is on screen, the app is in front
 * and the set isn't paused; the teacher's statistics, and the pace in the
 * student's own), and the answers waiting to be saved. Answers go to the
 * server a moment after each change, so another phone or a restart continues;
 * and at once when the screen is left or the app goes to the background.
 */
export function createKeeper(id: string, initialTimes: Record<string, number>) {
  const times: Record<string, number> = { ...initialTimes };
  let shown: string | null = null; // the question being counted
  let since: number | null = null;
  let stopped = false; // paused
  let dirty = false; // times changed since the last save
  let pending: Record<string, string | null> = {};
  let timer: ReturnType<typeof setTimeout> | undefined;

  const counting = () => (AppState.currentState === 'active' && !stopped ? Date.now() : null);

  /** Adds the time since the last tally to the question on screen, and starts counting again. */
  const tally = () => {
    if (shown && since != null) {
      const spent = Math.round((Date.now() - since) / 1000);
      if (spent > 0) {
        times[shown] = Math.min(21_600, (times[shown] ?? 0) + spent);
        dirty = true;
      }
    }
    since = counting();
  };

  const flush = () => {
    clearTimeout(timer);
    const batch = pending;
    pending = {};
    const sendTimes = dirty;
    dirty = false;
    if (!Object.keys(batch).length && !sendTimes) return;
    saveAnswers(id, batch, sendTimes ? { ...times } : undefined).catch((e) => {
      if (isTimeUp(e)) return; // the competition's time is over: nothing more is taken
      // Not saved (offline): it goes with the next one.
      pending = { ...batch, ...pending };
      dirty = dirty || sendTimes;
    });
  };

  return {
    /** A new question is on screen: the previous one is tallied first. */
    show(questionId: string) {
      tally();
      shown = questionId;
      since = counting();
    },
    tally,
    pause(on: boolean) {
      tally();
      stopped = on;
      since = counting();
    },
    /** An answer changed: saved a moment later. */
    answer(questionId: string, value: string | null) {
      pending[questionId] = value;
      clearTimeout(timer);
      timer = setTimeout(flush, 800);
    },
    flush,
    /** The screen is left, or the app goes to the background: everything is sent now. */
    leave() {
      tally();
      flush();
    },
    /** Handing in: nothing more is saved on its own; the times to send with it. */
    handIn(): Record<string, number> {
      clearTimeout(timer);
      pending = {};
      tally();
      dirty = false;
      return { ...times };
    },
    spentOn: (questionId: string) => times[questionId] ?? 0,
  };
}

export type Keeper = ReturnType<typeof createKeeper>;
