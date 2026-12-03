import { ActivityIndicator, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha, type Palette } from '@/design/colors';

import type { ButtonProps, ButtonVariant } from './Button.types';

// Android: Material 3's filled, tonal, outlined and text buttons, all full
// pills, answering with a ripple in the label's colour.
const LOOK: Record<ButtonVariant, { bg?: keyof Palette; fg: keyof Palette; outlined?: boolean; height: number; pad: number }> = {
  primary: { bg: 'primary', fg: 'onPrimary', height: 52, pad: 24 },
  tonal: { bg: 'accentTint', fg: 'accent', height: 52, pad: 24 },
  secondary: { fg: 'accent', outlined: true, height: 52, pad: 24 },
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
      radius={look.height / 2}
      rippleColor={withAlpha(fg, 0.16)}
      style={[disabled && { opacity: 0.4 }, style]}
      surfaceStyle={{
        backgroundColor: look.bg ? colors[look.bg] : 'transparent',
        borderWidth: look.outlined ? 1 : 0,
        borderColor: colors.lineStrong,
        paddingHorizontal: look.pad,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}>
      {/* The label keeps its space while loading so the button never changes
          size under the finger. */}
      <View style={{ minHeight: look.height - (look.outlined ? 2 : 0), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: loading ? 0 : 1 }}>
        {leading}
        {icon && <Icon as={icon} size={18} color={fg} strokeWidth={2} />}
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
