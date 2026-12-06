import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

import { FieldInput } from './TextField.shared';
import type { TextFieldProps } from './TextField.types';

// The label is above the field, inside its own box: nothing has to be left above it. (See the Android file.)
export const fieldTopRoom = 0;

// iOS: a filled, rounded field with its label above. The ring appears only
// with focus (accent) or an error (red).
export function TextField({ label, error, hint, secure = false, prefix, on: _on, ref, onFocus, onBlur, ...props }: TextFieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const ring = error ? colors.bad : focused ? colors.accent : 'transparent';
  return (
    <View style={{ gap: 8 }}>
      <Text variant="footnote" weight="semiBold" style={{ color: colors.ink2 }}>
        {label}
      </Text>
      <View
        style={{ height: 50, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.surface2, borderWidth: 1.5, borderColor: ring }}>
        {prefix && (
          <Text variant="body" style={{ color: colors.ink3, paddingLeft: 14 }}>
            {prefix}
          </Text>
        )}
        <FieldInput
          {...props}
          inputRef={ref}
          label={label}
          describedBy={error ?? hint}
          secure={secure}
          paddingLeft={prefix ? 2 : 14}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
      </View>
      {(error || hint) && (
        <Text variant="footnote" accessibilityLiveRegion={error ? 'polite' : 'none'} style={{ color: error ? colors.bad : colors.ink3 }}>
          {error ?? hint}
        </Text>
      )}
    </View>
  );
}
