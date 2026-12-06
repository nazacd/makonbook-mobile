import { ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

import type { ListRowProps } from './ListRow.types';

// iOS: a row in a grouped list. It highlights the moment a finger lands, like
// system lists, rather than scaling; a chevron says it opens something, and
// hairlines, inset to the text, separate rows.
export function ListRow({ label, subtitle, value, icon, onPress, destructive = false, separator = false, accessory, checked }: ListRowProps) {
  const colors = useColors();
  const inset = icon ? 50 : 16;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={checked !== undefined ? 'switch' : onPress ? 'button' : undefined}
      accessibilityState={checked !== undefined ? { checked } : undefined}
      accessibilityLabel={[label, subtitle, value].filter(Boolean).join(', ')}
      // A row with a switch doesn't light up: the switch moving is the answer.
      style={({ pressed }) => ({ backgroundColor: pressed && checked === undefined ? colors.surface2 : 'transparent' })}>
      {icon && (
        <View style={{ position: 'absolute', left: 16, top: 0, bottom: 0, justifyContent: 'center' }}>
          <Icon as={icon} size={20} color={destructive ? colors.bad : colors.ink2} />
        </View>
      )}
      <View style={[{ marginLeft: inset }, separator && { borderTopWidth: 1, borderTopColor: colors.line }]}>
        <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingRight: 16 }}>
          <View style={{ flex: 1 }}>
            <Text variant="body" style={{ color: destructive ? colors.bad : colors.ink }}>
              {label}
            </Text>
            {subtitle && (
              <Text variant="footnote" style={{ color: colors.ink3 }}>
                {subtitle}
              </Text>
            )}
          </View>
          {value !== undefined && (
            <Text variant="body" style={{ color: colors.ink2, flexShrink: 1 }} numberOfLines={1}>
              {value}
            </Text>
          )}
          {accessory ?? (onPress && !destructive && <Icon as={ChevronRight} size={18} color={colors.ink3} />)}
        </View>
      </View>
    </Pressable>
  );
}
