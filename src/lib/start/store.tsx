import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/lib/auth/session';
import { useParent } from '@/lib/parent/session';

import type { Check } from './check';
import { EMPTY_DRAFT, type Draft, type QuestionName } from './draft';

// The first run: what a new phone shows before anyone has an account. A few
// slides, the onboarding questions, a quick check, then the account; the
// answers wait here, on the phone, until there is an account to give them to
// (`components/start/HandOff`). Kept as it goes, so leaving in the middle and
// coming back picks up at the same question.

/** Who is holding the phone, from the first question. */
export type Who = 'new' | 'enrolled' | 'parent';

export type StartState = {
  /** The first run is over on this phone: finished, skipped, or someone has signed in here. */
  seen: boolean;
  who: Who | null;
  /** Which question they are on; null before the first. By name: the dream university is only asked when its list loads. */
  step: QuestionName | null;
  draft: Draft;
  check: Check | null;
};

const EMPTY: StartState = { seen: false, who: null, step: null, draft: EMPTY_DRAFT, check: null };
const STORAGE = '@makonbook/start';

type StartContext = {
  /** False until what the phone kept has been read. */
  ready: boolean;
  state: StartState;
  patch: (change: Partial<StartState>) => void;
  answer: (change: Partial<Draft>) => void;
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
        if (raw) setState({ ...EMPTY, ...(JSON.parse(raw) as Partial<StartState>) });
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
  const clear = useCallback(() => setState((s) => ({ ...EMPTY, seen: s.seen })), []);

  const value = useMemo(() => ({ ready, state, patch, answer, clear }), [ready, state, patch, answer, clear]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStart(): StartContext {
  const value = useContext(Context);
  if (!value) throw new Error('useStart must be used inside StartProvider');
  return value;
}
