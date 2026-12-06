import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { springs } from '@/design/motion';

import { FieldInput } from './TextField.shared';
import type { TextFieldProps } from './TextField.types';

const HEIGHT = 56;

// The raised label sits on the outline, half of it above the field's own box.
// A field that is the first thing in a scroll view (which cuts what leaves it)
// needs this much room above it, or the label loses its top.
export const fieldTopRoom = 8;

// Android: Material 3's outlined field. The label rests inside like a
// placeholder and rises onto the outline once the field has focus or text;
// the outline turns accent with focus and red with an error.
export function TextField({ label, error, hint, secure = false, prefix, on = 'bg', ref, onFocus, onBlur, onChangeText, placeholder, ...props }: TextFieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const [typed, setTyped] = useState(Boolean(props.defaultValue));
  const filled = props.value !== undefined ? props.value !== '' : typed;
  const raised = focused || filled;

  const rise = useSharedValue(raised ? 1 : 0);
  useEffect(() => {
    rise.set(withSpring(raised ? 1 : 0, springs.default));
  }, [raised, rise]);
  const labelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -(HEIGHT / 2) * rise.value }, { scale: 1 - 0.22 * rise.value }],
  }));

  const outline = error ? colors.bad : focused ? colors.accent : colors.lineStrong;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1.5, borderColor: outline }}>
        {prefix && raised && (
          <Text variant="body" style={{ color: colors.ink3, paddingLeft: 16 }}>
            {prefix}
          </Text>
        )}
        <FieldInput
          {...props}
          inputRef={ref}
          label={label}
          describedBy={error ?? hint}
          secure={secure}
          paddingLeft={prefix && raised ? 2 : 16}
          // The resting label stands where a placeholder would.
          placeholder={raised ? placeholder : undefined}
          onChangeText={(text) => {
            setTyped(text !== '');
            onChangeText?.(text);
          }}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: 12, top: 0, height: HEIGHT - 3, justifyContent: 'center', transformOrigin: 'left center' }, labelStyle]}>
          {/* Its own patch of the surface behind it cuts the outline where the raised label sits. */}
          {/* The input already carries the label for screen readers. */}
          <Text
            variant="body"
            numberOfLines={1}
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={{ color: error ? colors.bad : focused ? colors.accent : colors.ink2, backgroundColor: colors[on], paddingHorizontal: 4 }}>
            {label}
          </Text>
        </Animated.View>
      </View>
      {(error || hint) && (
        <Text variant="footnote" accessibilityLiveRegion={error ? 'polite' : 'none'} style={{ color: error ? colors.bad : colors.ink2, paddingHorizontal: 16 }}>
          {error ?? hint}
        </Text>
      )}
    </View>
  );
}
