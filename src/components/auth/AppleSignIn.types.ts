import type { AppleCredential } from '@/lib/api/accounts';

export type AppleSignInProps = {
  /** Apple's sheet ended with a credential: exchange it for a session. The button waits while this runs. */
  onCredential: (credential: AppleCredential) => Promise<void>;
  /** Something went wrong on the phone's side (not a cancel, which is silent). */
  onFailed: () => void;
  disabled?: boolean;
};
