import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';

import type { SegmentedControlProps } from './SegmentedControl.types';

// iOS: the system's segmented control in our colours. The chosen segment sits
// raised on a grey track; each is at least 44 pt tall. A selection haptic
// marks a change, never a repeat tap.
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedControlProps<T>) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: 'row', gap: 3, padding: 3, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.surface2 }}>
      {options.map((o) => {
        const selected = o.value === value;
        const color = selected ? colors.ink : colors.ink2;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onChange(o.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.count === undefined ? o.label : `${o.label}, ${o.count}`}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 44,
              borderRadius: 11,
              borderCurve: 'continuous',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
              flexDirection: 'row',
              gap: 6,
              backgroundColor: selected ? colors.surface : pressed ? colors.line : 'transparent',
              borderWidth: selected ? 1 : 0,
              borderColor: colors.line,
            })}>
            {o.icon && <Icon as={o.icon} size={16} color={color} />}
            <Text variant="subhead" weight={selected ? 'bold' : 'medium'} maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ color }}>
              {o.label}
            </Text>
            {o.count !== undefined && (
              <Text variant="footnote" maxFontSizeMultiplier={1.3} style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                {o.count}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
