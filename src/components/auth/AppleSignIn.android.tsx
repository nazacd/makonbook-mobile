import type { AppleSignInProps } from './AppleSignIn.types';

// Sign in with Apple is for iPhones: Android (and the web build) show nothing
// and never load Apple's module.
export function AppleSignIn(_props: AppleSignInProps) {
  return null;
}
