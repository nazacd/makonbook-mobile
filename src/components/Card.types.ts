import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import type { Hue } from '@/design/colors';

export type CardProps = {
  children: ReactNode;
  /** The card's category colour, shown as a faint tint from its top edge. */
  tint?: Hue;
  /** Makes the whole card a button. */
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Inner padding; 18 by default, 0 for cards that hold their own rows or an image. */
  padding?: number;
  /** Layout of the card in its parent: margins, flex. */
  style?: StyleProp<ViewStyle>;
};
