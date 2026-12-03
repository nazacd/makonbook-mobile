import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

// primary: the one main action on a screen. tonal: a second action that still
// matters. secondary: a quiet alternative. plain and destructive: text only.
export type ButtonVariant = 'primary' | 'tonal' | 'secondary' | 'plain' | 'destructive';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Drawn before the label. */
  icon?: LucideIcon;
  /** A mark of its own before the label, in its own colours: a provider's logo. */
  leading?: ReactNode;
  /** Shows a spinner in place of the label and ignores presses. */
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};
