import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { springs } from '@/design/motion';

import type { TappableProps } from './Tappable.types';

// iOS: a surface that sinks the instant a finger lands and springs back on
// release. The spring starts from wherever the surface is, so a quick tap-tap
// or a press cancelled by dragging away never jumps. With Reduce Motion on it
// dims instead of scaling.
export function Tappable({ children, style, surfaceStyle, radius = 0, pressedScale = 0.97, onPressIn, onPressOut, ...props }: TappableProps) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() =>
    reduceMotion ? { opacity: 1 - pressed.value * 0.35 } : { transform: [{ scale: 1 - pressed.value * (1 - pressedScale) }] },
  );

  return (
    <Animated.View style={[style, animatedStyle]}>
      <Pressable
        {...props}
        style={[{ borderRadius: radius, borderCurve: 'continuous' }, surfaceStyle]}
        onPressIn={(e) => {
          pressed.set(withSpring(1, springs.press));
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          pressed.set(withSpring(0, springs.default));
          onPressOut?.(e);
        }}>
        {children}
      </Pressable>
    </Animated.View>
  );
}
