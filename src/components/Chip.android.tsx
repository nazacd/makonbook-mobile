import { Check } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';

import { CHIP_TONE, type ChipProps } from './Chip.types';

// Android: a status label is a small tinted pill; a filter is Material 3's
// filter chip, an outlined 8 dp shape that fills and gains a check when on.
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
      radius={8}
      hitSlop={6}
      rippleColor={withAlpha(colors.accent, 0.16)}
      style={{ alignSelf: 'flex-start' }}
      surfaceStyle={{
        height: 32,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: selected ? colors.accentTint : colors.lineStrong,
        backgroundColor: selected ? colors.accentTint : 'transparent',
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}>
      {selected ? <Icon as={Check} size={16} color={fg} strokeWidth={2.4} /> : icon && <Icon as={icon} size={16} color={fg} />}
      <Text variant="subhead" weight="bold" maxFontSizeMultiplier={1.3} style={{ color: fg }}>
        {label}
      </Text>
    </Tappable>
  );
}
