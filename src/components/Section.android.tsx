import { View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

import type { SectionProps } from './Section.types';

// Android: a Material list group. The title is a subheader in the accent
// colour; the rows sit on one tonal surface.
export function Section({ title, footer, children, style }: SectionProps) {
  const colors = useColors();
  return (
    <View style={[{ gap: 8 }, style]}>
      {title && (
        <Text variant="subhead" weight="bold" accessibilityRole="header" style={{ color: colors.accent, paddingHorizontal: 16 }}>
          {title}
        </Text>
      )}
      <View style={{ backgroundColor: colors.tone1, borderRadius: 20, overflow: 'hidden' }}>{children}</View>
      {footer && (
        <Text variant="footnote" style={{ color: colors.ink2, paddingHorizontal: 16 }}>
          {footer}
        </Text>
      )}
    </View>
  );
}
