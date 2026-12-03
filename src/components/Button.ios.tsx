import { ActivityIndicator, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, type Palette } from '@/design/colors';

import type { ButtonProps, ButtonVariant } from './Button.types';

// iOS: filled, tinted and grey buttons with continuous corners, 50 pt tall;
// plain and destructive are text. Heights are in points, not classes:
// NativeWind's rem is 14 px on native and 16 on web.
const LOOK: Record<ButtonVariant, { bg?: keyof Palette; fg: keyof Palette; height: number; pad: number }> = {
  primary: { bg: 'primary', fg: 'onPrimary', height: 50, pad: 22 },
  tonal: { bg: 'accentTint', fg: 'accent', height: 50, pad: 22 },
  secondary: { bg: 'surface2', fg: 'ink', height: 50, pad: 22 },
  plain: { fg: 'accent', height: 44, pad: 14 },
  destructive: { fg: 'bad', height: 44, pad: 14 },
};

export function Button({ label, onPress, variant = 'primary', icon, leading, loading = false, disabled = false, style, accessibilityHint }: ButtonProps) {
  const colors = useColors();
  const inactive = disabled || loading;
  const look = LOOK[variant];
  const fg = colors[look.fg];
  return (
    <Tappable
      onPress={onPress}
      disabled={inactive}
      radius={14}
      style={[disabled && { opacity: 0.4 }, style]}
      surfaceStyle={{ backgroundColor: look.bg ? colors[look.bg] : 'transparent', paddingHorizontal: look.pad }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}>
      {/* The label keeps its space while loading so the button never changes
          size under the finger. */}
      <View style={{ minHeight: look.height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: loading ? 0 : 1 }}>
        {leading}
        {icon && <Icon as={icon} size={19} color={fg} strokeWidth={2} />}
        <Text variant="headline" maxFontSizeMultiplier={1.3} style={{ color: fg, textAlign: 'center' }}>
          {label}
        </Text>
      </View>
      {loading && (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={fg} />
        </View>
      )}
    </Tappable>
  );
}
