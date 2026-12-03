import { View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';

// Big number, tiny label: a figure in extra-bold tabular numbers over what it
// counts.
export function Stat({ value, label, size = 28, color }: { value: string | number; label: string; size?: number; color?: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`}>
      <Text
        maxFontSizeMultiplier={1.2}
        style={{ fontFamily: fonts.extraBold, fontSize: size, lineHeight: Math.round(size * 1.15), letterSpacing: -0.03 * size, color: color ?? colors.ink, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        {label}
      </Text>
    </View>
  );
}
