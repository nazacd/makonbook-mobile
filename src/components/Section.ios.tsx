import { View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

import type { SectionProps } from './Section.types';

// iOS: an inset grouped section. Rows share one white rounded box on the
// canvas, with a small label above and a note below.
export function Section({ title, footer, children, style }: SectionProps) {
  const colors = useColors();
  return (
    <View style={[{ gap: 8 }, style]}>
      {title && (
        <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink3, paddingHorizontal: 16 }}>
          {title}
        </Text>
      )}
      <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' }}>
        {children}
      </View>
      {footer && (
        <Text variant="footnote" style={{ color: colors.ink3, paddingHorizontal: 16 }}>
          {footer}
        </Text>
      )}
    </View>
  );
}
