import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/lib/auth/session';
import { useParent } from '@/lib/parent/session';

import type { PlacementSubject } from '@/lib/types';

import { EMPTY_DRAFT, type Draft, type QuestionName } from './draft';
import { readLevels, type LevelResult, type Levels } from './levels';

// The first run: what a new phone shows before anyone has an account. A few
// slides, the onboarding questions, the offer of the Level Check, then the
// account; the answers and the Level Check's levels wait here, on the phone,
// until there is an account to give them to (`components/start/HandOff`).
// Kept as it goes, so leaving in the middle and coming back picks up at the
// same question.

/** Who is holding the phone, from the first question. */
export type Who = 'new' | 'enrolled' | 'parent';

export type StartState = {
  /** The first run is over on this phone: finished, skipped, or someone has signed in here. */
  seen: boolean;
  who: Who | null;
  /** Which question they are on; null before the first. By name: the dream university is only asked when its list loads. */
  step: QuestionName | null;
  draft: Draft;
  /** What the Level Check said, per subject taken during the first run. */
  levels: Levels;
};

const EMPTY: StartState = { seen: false, who: null, step: null, draft: EMPTY_DRAFT, levels: {} };
const STORAGE = '@makonbook/start';

type StartContext = {
  /** False until what the phone kept has been read. */
  ready: boolean;
  state: StartState;
  patch: (change: Partial<StartState>) => void;
  answer: (change: Partial<Draft>) => void;
  /** A Level Check was finished during the first run. */
  placed: (subject: PlacementSubject, result: LevelResult) => void;
  /** The answers were handed to an account, or are no longer wanted. */
  clear: () => void;
};

const Context = createContext<StartContext | null>(null);

export function StartProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const parent = useParent();
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<StartState>(EMPTY);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE)
      .then((raw) => {
        if (!raw) return;
        // `check` was the ten-question quiz the Level Check replaced: what a phone kept of it is dropped.
        const kept = JSON.parse(raw) as Partial<StartState> & { check?: unknown };
        delete kept.check;
        setState({ ...EMPTY, ...kept, levels: readLevels(kept.levels) });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // Someone signed in here, or a parent added a child: this phone is past its
  // first run, whatever happens later (signing out leads to Welcome).
  const used = status === 'signedIn' || parent.kids.length > 0;
  if (ready && used && !state.seen) setState({ ...state, seen: true });

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE, JSON.stringify(state)).catch(() => {});
  }, [ready, state]);

  const patch = useCallback((change: Partial<StartState>) => setState((s) => ({ ...s, ...change })), []);
  const answer = useCallback((change: Partial<Draft>) => setState((s) => ({ ...s, draft: { ...s.draft, ...change } })), []);
  const placed = useCallback((subject: PlacementSubject, result: LevelResult) => setState((s) => ({ ...s, levels: { ...s.levels, [subject]: result } })), []);
  const clear = useCallback(() => setState((s) => ({ ...EMPTY, seen: s.seen })), []);

  const value = useMemo(() => ({ ready, state, patch, answer, placed, clear }), [ready, state, patch, answer, placed, clear]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStart(): StartContext {
  const value = useContext(Context);
  if (!value) throw new Error('useStart must be used inside StartProvider');
  return value;
}

/** A new phone still in its first run: nobody has signed in here, no parent has added a child, and it wasn't finished or put off. */
export function useFirstRun(): boolean {
  const { status } = useAuth();
  const parent = useParent();
  const { state } = useStart();
  return status !== 'signedIn' && parent.kids.length === 0 && !state.seen;
}
