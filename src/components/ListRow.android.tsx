import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';

import type { ListRowProps } from './ListRow.types';

// Android: a Material list item. 56 dp, a ripple from the finger, no chevron
// and no dividers: the row's own space separates it from the next.
export function ListRow({ label, subtitle, value, icon, onPress, destructive = false, accessory, checked }: ListRowProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      android_ripple={{ color: withAlpha(colors.ink, 0.12) }}
      accessibilityRole={checked !== undefined ? 'switch' : onPress ? 'button' : undefined}
      accessibilityState={checked !== undefined ? { checked } : undefined}
      accessibilityLabel={[label, subtitle, value].filter(Boolean).join(', ')}>
      <View style={{ minHeight: subtitle ? 68 : 56, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8, paddingHorizontal: 16 }}>
        {icon && <Icon as={icon} size={24} color={destructive ? colors.bad : colors.ink2} />}
        <View style={{ flex: 1 }}>
          <Text variant="body" style={{ color: destructive ? colors.bad : colors.ink }}>
            {label}
          </Text>
          {subtitle && (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {subtitle}
            </Text>
          )}
        </View>
        {value !== undefined && (
          <Text variant="subhead" style={{ color: colors.ink2, flexShrink: 1 }} numberOfLines={1}>
            {value}
          </Text>
        )}
        {accessory}
      </View>
    </Pressable>
  );
}
