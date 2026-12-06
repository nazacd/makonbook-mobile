import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';

export type ListRowProps = {
  label: string;
  /** A second, quieter line under the label. */
  subtitle?: string;
  /** Shown at the row's end: the current setting, a count. */
  value?: string;
  icon?: LucideIcon;
  /** Without it the row is plain information, not a button. */
  onPress?: () => void;
  destructive?: boolean;
  /** Draws the hairline above this row (every row but the first in a group). iOS only. */
  separator?: boolean;
  /** Shown at the end in place of the chevron: a switch, a badge. */
  accessory?: ReactNode;
  /** Makes the row a switch (the switch itself goes in `accessory`): screen readers say on or off, and a press anywhere on the row flips it through `onPress`. */
  checked?: boolean;
};
