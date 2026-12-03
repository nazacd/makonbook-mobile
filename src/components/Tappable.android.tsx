import { Pressable, View } from 'react-native';

import { useColors, withAlpha } from '@/design/colors';

import type { TappableProps } from './Tappable.types';

// Android: a surface that answers with Material's ripple, spreading from the
// finger. The wrapper clips the ripple to the surface's corners.
export function Tappable({ children, style, surfaceStyle, radius = 0, rippleColor, pressedScale: _pressedScale, ...props }: TappableProps) {
  const colors = useColors();
  return (
    <View style={[style, { borderRadius: radius, overflow: 'hidden' }]}>
      <Pressable {...props} android_ripple={{ color: rippleColor ?? withAlpha(colors.ink, 0.12) }} style={[{ borderRadius: radius }, surfaceStyle]}>
        {children}
      </Pressable>
    </View>
  );
}
