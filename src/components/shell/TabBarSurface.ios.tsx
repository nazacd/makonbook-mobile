import { Glass } from '@/components/Glass';

import type { TabBarSurfaceProps } from './TabBarSurface.types';

/** iOS: the bar is chrome, floating over the bottom so content scrolls under its glass (Liquid Glass on iOS 26, the system material before, opaque with Reduce Transparency). */
export function TabBarSurface({ children, style }: TabBarSurfaceProps) {
  return <Glass style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, style]}>{children}</Glass>;
}

/** Glass has no one colour to match: the centre button floats on its shadow there. */
export function useBarColor(): string | null {
  return null;
}
