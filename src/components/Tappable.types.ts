import type { ReactNode } from 'react';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';

export type TappableProps = Omit<PressableProps, 'children' | 'style' | 'android_ripple'> & {
  children: ReactNode;
  /** Layout of the outer wrapper: margins, flex, alignSelf, a shadow. */
  style?: StyleProp<ViewStyle>;
  /** The surface itself: background, padding, border. */
  surfaceStyle?: StyleProp<ViewStyle>;
  /** Corner radius of the surface; the press feedback is clipped to it. */
  radius?: number;
  /** Android: the ripple's colour. Defaults to the ink at low strength. */
  rippleColor?: string;
  /** iOS: how far the surface sinks on press. Smaller for large surfaces. */
  pressedScale?: number;
};
