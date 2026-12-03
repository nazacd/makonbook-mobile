import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type GlassProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  /** A colour for the surface itself (the Scan button's purple). */
  tint?: string;
  /** iOS 26: the glass reacts to touch. For buttons only. */
  interactive?: boolean;
};
