import { View } from 'react-native';

import { useColors } from '@/design/colors';

import type { GlassProps } from './Glass.types';

// Android has no glass and doesn't imitate it: a floating layer is a solid
// tonal surface, one step above what it floats over.
export function Glass({ children, style, radius = 0, tint }: GlassProps) {
  const colors = useColors();
  return <View style={[{ borderRadius: radius, backgroundColor: tint ?? colors.tone3 }, style]}>{children}</View>;
}
