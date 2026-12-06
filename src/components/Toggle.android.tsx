import { useEffect } from 'react';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useColors } from '@/design/colors';

import type { ToggleProps } from './Toggle.types';

const WIDTH = 52;
const HEIGHT = 32;
const OUTLINE = 2;

// Android: Material 3's switch (React Native's own is the older Material one).
// Off, an outlined track with a small handle; on, the track fills with the
// primary colour and the handle grows. It only shows the value: it sits at the
// end of a ListRow that says `checked`, and the whole row takes the press, with
// its ripple, and speaks for it.
export function Toggle({ value }: ToggleProps) {
  const colors = useColors();
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(value ? 1 : 0, { duration: 150 });
  }, [on, value]);

  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(on.value, [0, 1], [colors.tone3, colors.primary]), borderColor: interpolateColor(on.value, [0, 1], [colors.ink3, colors.primary]) }));
  const handle = useAnimatedStyle(() => {
    const size = interpolate(on.value, [0, 1], [16, 24]);
    // Centred in the track's height; its middle moves from 16 dp in from the left to 16 dp in from the right.
    const centre = interpolate(on.value, [0, 1], [HEIGHT / 2, WIDTH - HEIGHT / 2]);
    return { width: size, height: size, borderRadius: size / 2, left: centre - size / 2 - OUTLINE, top: (HEIGHT - size) / 2 - OUTLINE, backgroundColor: interpolateColor(on.value, [0, 1], [colors.ink3, colors.onPrimary]) };
  });

  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[{ width: WIDTH, height: HEIGHT, borderRadius: HEIGHT / 2, borderWidth: OUTLINE }, track]}>
      <Animated.View style={[{ position: 'absolute' }, handle]} />
    </Animated.View>
  );
}
