import { X } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';

import type { SheetHeaderProps } from './SheetHeader.types';

// Android: a bottom sheet's own header. A drag handle, the title at the
// start and a close button at the end.
export function SheetHeader({ title, onClose, closeLabel = 'Close' }: SheetHeaderProps) {
  const colors = useColors();
  return (
    <View>
      <View style={{ alignSelf: 'center', width: 32, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong, marginTop: 12, marginBottom: 4 }} />
      <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 8 }}>
        <Text variant="title3" accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: colors.ink }}>
          {title}
        </Text>
        <View style={{ borderRadius: 24, overflow: 'hidden' }}>
          <Pressable
            onPress={onClose}
            android_ripple={{ color: withAlpha(colors.ink, 0.12) }}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Icon as={X} size={24} color={colors.ink2} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
