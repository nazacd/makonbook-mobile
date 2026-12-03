import type { LucideIcon } from 'lucide-react-native';

export type SegmentedControlProps<T extends string> = {
  options: { value: T; label: string; icon?: LucideIcon; /** A count shown after the label. */ count?: number }[];
  value: T;
  onChange: (value: T) => void;
  /** Read by screen readers before each option, e.g. "Appearance". */
  accessibilityLabel: string;
};
