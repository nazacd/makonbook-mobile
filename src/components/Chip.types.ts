import type { LucideIcon } from 'lucide-react-native';

import type { Palette } from '@/design/colors';

export type ChipTone = 'neutral' | 'primary' | 'good' | 'watch' | 'bad' | 'info' | 'math' | 'english';

/** Background and text token for each tone. */
export const CHIP_TONE: Record<ChipTone, { bg: keyof Palette; fg: keyof Palette }> = {
  neutral: { bg: 'surface2', fg: 'ink2' },
  primary: { bg: 'accentTint', fg: 'accent' },
  good: { bg: 'goodTint', fg: 'good' },
  watch: { bg: 'watchTint', fg: 'watch' },
  bad: { bg: 'badTint', fg: 'bad' },
  info: { bg: 'infoTint', fg: 'info' },
  math: { bg: 'mathTint', fg: 'math' },
  english: { bg: 'englishTint', fg: 'english' },
};

export type ChipProps = {
  label: string;
  /** A status label's colour. Ignored once the chip is a choice (onPress). */
  tone?: ChipTone;
  icon?: LucideIcon;
  /** With onPress the chip is a choice that can be on or off: a filter. */
  onPress?: () => void;
  selected?: boolean;
};
