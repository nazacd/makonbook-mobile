import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import * as haptics from '@/design/haptics';

import type { SegmentedControlProps } from './SegmentedControl.types';

// Android: Material 3's segmented buttons. One outlined pill split into
// segments; the chosen one fills with the accent tint and gains a check. A
// selection haptic marks a change, never a repeat tap.
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedControlProps<T>) {
  const colors = useColors();
  // Up to three segments have room for a check or an icon beside the word.
  const roomy = options.length <= 3;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: 'row', height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.lineStrong, overflow: 'hidden' }}>
      {options.map((o, i) => {
        const selected = o.value === value;
        const color = selected ? colors.accent : colors.ink;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onChange(o.value);
            }}
            android_ripple={{ color: withAlpha(colors.accent, 0.16) }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.count === undefined ? o.label : `${o.label}, ${o.count}`}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
              flexDirection: 'row',
              gap: 6,
              backgroundColor: selected ? colors.accentTint : 'transparent',
              borderLeftWidth: i === 0 ? 0 : 1,
              borderLeftColor: colors.lineStrong,
            }}>
            {/* With four or more segments there is no room for the check beside the word: the fill alone says which is chosen, and it is announced as selected. */}
            {selected && roomy ? <Icon as={Check} size={16} color={color} strokeWidth={2.4} /> : roomy && o.icon && <Icon as={o.icon} size={16} color={color} />}
            <Text variant="subhead" weight="bold" maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ color }}>
              {o.label}
            </Text>
            {o.count !== undefined && (
              <Text variant="footnote" maxFontSizeMultiplier={1.3} style={{ color: selected ? colors.accent : colors.ink2, fontVariant: ['tabular-nums'] }}>
                {o.count}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
