import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

import { CHIP_TONE, type ChipProps } from './Chip.types';

// iOS: capsules. A status label is a small tinted pill; a filter is a taller
// capsule that fills with the accent tint when it is on.
export function Chip({ label, tone = 'neutral', icon, onPress, selected = false }: ChipProps) {
  const colors = useColors();
  if (!onPress) {
    const { bg, fg } = CHIP_TONE[tone];
    return (
      <View style={{ alignSelf: 'flex-start', height: 24, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors[bg] }}>
        {icon && <Icon as={icon} size={13} color={colors[fg]} strokeWidth={2.2} />}
        <Text variant="caption" weight="bold" maxFontSizeMultiplier={1.3} style={{ color: colors[fg] }}>
          {label}
        </Text>
      </View>
    );
  }
  const fg = selected ? colors.accent : colors.ink2;
  return (
    <Tappable
      onPress={onPress}
      radius={17}
      hitSlop={5}
      style={{ alignSelf: 'flex-start' }}
      surfaceStyle={{ height: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, backgroundColor: selected ? colors.accentTint : colors.surface2 }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}>
      {icon && <Icon as={icon} size={15} color={fg} />}
      <Text variant="subhead" weight={selected ? 'bold' : 'semiBold'} maxFontSizeMultiplier={1.3} style={{ color: fg }}>
        {label}
      </Text>
    </Tappable>
  );
}
