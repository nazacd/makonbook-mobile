import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

import type { SheetHeaderProps } from './SheetHeader.types';

// iOS: a sheet's own title bar. The title is centred and Done sits at the
// trailing edge; the system draws the grabber above it. Kept as one native
// view (`collapsable={false}`) so react-native-screens' formSheet ScrollView
// sizing places the scroll view below the header instead of at y = 0.
export function SheetHeader({ title, onClose, closeLabel = 'Done' }: SheetHeaderProps) {
  const colors = useColors();
  return (
    <View collapsable={false} style={{ height: 56, justifyContent: 'center', paddingTop: 8 }}>
      <Text variant="headline" accessibilityRole="header" numberOfLines={1} style={{ color: colors.ink, textAlign: 'center', paddingHorizontal: 84 }}>
        {title}
      </Text>
      <View style={{ position: 'absolute', right: 6, top: 8, bottom: 0, justifyContent: 'center' }}>
        <Button label={closeLabel} variant="plain" onPress={onClose} />
      </View>
    </View>
  );
}
