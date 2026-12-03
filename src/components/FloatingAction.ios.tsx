import { View } from 'react-native';

import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

import type { FloatingActionProps } from './FloatingAction.types';

const SIZE = 56;

// iOS: the screen's main action as a floating glass button in the brand
// purple, over the content and above the tab bar (the student's Scan).
export function FloatingAction({ icon, label, onPress, extended = false, accessibilityHint, style }: FloatingActionProps) {
  const colors = useColors();
  return (
    <Tappable onPress={onPress} radius={SIZE / 2} pressedScale={0.94} style={style} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={accessibilityHint}>
      <Glass radius={SIZE / 2} tint={colors.primary} interactive>
        <View style={{ height: SIZE, minWidth: SIZE, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: extended ? 20 : 0 }}>
          <Icon as={icon} size={24} color={colors.onPrimary} strokeWidth={2} />
          {extended && (
            <Text variant="headline" maxFontSizeMultiplier={1.2} style={{ color: colors.onPrimary }}>
              {label}
            </Text>
          )}
        </View>
      </Glass>
    </Tappable>
  );
}
