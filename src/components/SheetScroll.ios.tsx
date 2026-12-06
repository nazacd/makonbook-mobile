import { ScrollView } from 'react-native';

import type { SheetScrollProps } from './SheetScroll.types';

// iOS: the system's sheet follows its scroll view by itself. (See the Android file.)
export function SheetScroll(props: SheetScrollProps) {
  return <ScrollView {...props} />;
}
