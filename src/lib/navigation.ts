import { router } from 'expo-router';

import { useAuth } from '@/lib/auth/session';
import { useFirstRun } from '@/lib/start/store';

// "Home" depends on who is using the phone: Classes when signed in, the
// welcome screen otherwise. Navigating to "/" doesn't work signed out — "/"
// is the guarded Classes tab, so the navigation goes nowhere.
export function useHomeHref(): '/' | '/welcome' {
  return useAuth().status === 'signedIn' ? '/' : '/welcome';
}

// dismissTo goes back down the stack to home when it is already there (the
// usual case: welcome → Level Check → test), so the screens leave the way they
// came; otherwise it replaces the current screen with home.
export function useGoHome() {
  const home = useHomeHref();
  return () => router.dismissTo(home);
}

// Where the Level Check leaves to. Taken on its own it goes home. In the first
// run it was offered between the questions and the account (`start/level`), so
// leaving it, or finishing it, goes back there: the offer shows what was done
// and leads on. Which it is comes from the phone's state, not from how the
// test was opened, so a test taken up again after a restart leaves the right way.
export function useLeavePlacement(): { href: '/' | '/welcome' | '/start/level'; leave: () => void; firstRun: boolean } {
  const firstRun = useFirstRun();
  const home = useHomeHref();
  const href = firstRun ? '/start/level' : home;
  return { href, leave: () => router.dismissTo(href), firstRun };
}
