import { Switch } from 'react-native';

import { useColors } from '@/design/colors';

import type { ToggleProps } from './Toggle.types';

// iOS: the system's own switch, in the app's colour when on. It sits at the
// end of a ListRow that says `checked`, and the row speaks for it. React
// Native starts its switch at the top of a row (alignSelf: 'flex-start'); in
// a list it belongs in the middle, like the chevrons.
export function Toggle({ value, onChange }: ToggleProps) {
  const colors = useColors();
  return <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary }} style={{ alignSelf: 'center' }} accessibilityElementsHidden importantForAccessibility="no" />;
}
