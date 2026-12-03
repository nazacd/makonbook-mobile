import { View } from 'react-native';

import { useColors } from '@/design/colors';

import type { TabBarSurfaceProps } from './TabBarSurface.types';

/** Android: the bar is a tonal surface one step above the canvas. No glass, no blur, no line. */
export function TabBarSurface({ children, style }: TabBarSurfaceProps) {
  const colors = useColors();
  return <View style={[{ backgroundColor: colors.tone2 }, style]}>{children}</View>;
}

/** The bar's own colour, for what must match it (the ring around the centre button). */
export function useBarColor(): string | null {
  return useColors().tone2;
}
