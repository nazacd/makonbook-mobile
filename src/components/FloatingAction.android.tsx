import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';

import type { FloatingActionProps } from './FloatingAction.types';

const SIZE = 56;
const RADIUS = 16;

// Android: Material 3's floating action button, the screen's main action
// (the student's Scan). A tinted rounded square that floats above the content
// on its own shadow; extended, it carries its label.
export function FloatingAction({ icon, label, onPress, extended = false, accessibilityHint, style }: FloatingActionProps) {
  const colors = useColors();
  return (
    <Tappable
      onPress={onPress}
      radius={RADIUS}
      rippleColor={withAlpha(colors.accent, 0.2)}
      // The shadow belongs to the wrapper, which needs the colour to cast it.
      style={[{ backgroundColor: colors.accentTint, elevation: 6 }, style]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}>
      <View style={{ height: SIZE, minWidth: SIZE, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: extended ? 20 : 0 }}>
        <Icon as={icon} size={24} color={colors.accent} strokeWidth={2} />
        {extended && (
          <Text variant="headline" maxFontSizeMultiplier={1.2} style={{ color: colors.accent }}>
            {label}
          </Text>
        )}
      </View>
    </Tappable>
  );
}
