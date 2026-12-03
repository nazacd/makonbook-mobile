import { Eye, EyeOff } from 'lucide-react-native';
import { useState, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { Icon } from '@/components/Icon';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';

type FieldInputProps = Omit<TextInputProps, 'style' | 'placeholderTextColor' | 'secureTextEntry'> & {
  label: string;
  /** Read after the label by screen readers: the error, or the hint. */
  describedBy?: string | null;
  secure: boolean;
  /** Left padding of the text; smaller when something is drawn before it. */
  paddingLeft: number;
  inputRef?: Ref<TextInput>;
};

// The part of a text field both platforms share: the input itself and, for
// passwords, the Show/Hide control. Each platform draws its own box and label
// around it.
export function FieldInput({ label, describedBy, secure, paddingLeft, inputRef, ...props }: FieldInputProps) {
  const colors = useColors();
  const [revealed, setRevealed] = useState(false);
  return (
    <>
      <TextInput
        ref={inputRef}
        {...props}
        accessibilityLabel={label}
        accessibilityHint={describedBy ?? undefined}
        secureTextEntry={secure && !revealed}
        placeholderTextColor={colors.ink3}
        selectionColor={colors.accent}
        maxFontSizeMultiplier={1.4}
        // Layout as a plain style, not classes: on Android the padding classes
        // didn't reach the native input and text sat against the left edge.
        // minWidth 0 lets the input shrink to leave room for the eye button.
        // On web, the browser's focus outline would draw a second, square ring.
        style={[styles.input, { color: colors.ink, paddingLeft }, Platform.OS === 'web' && { outlineWidth: 0 }]}
      />
      {secure && (
        <Pressable
          onPress={() => setRevealed((r) => !r)}
          style={{ alignSelf: 'stretch', width: 52, alignItems: 'center', justifyContent: 'center' }}
          accessibilityRole="button"
          accessibilityLabel={revealed ? 'Hide password' : 'Show password'}>
          {/* The icon shows what a tap does: an open eye reveals, a struck
              eye hides again. */}
          {({ pressed }) => <Icon as={revealed ? EyeOff : Eye} size={22} color={pressed ? colors.ink : colors.ink2} />}
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    paddingRight: 16,
    // Android adds its own vertical padding, which pushes the text off-centre.
    paddingVertical: 0,
    fontSize: 16,
    fontFamily: fonts.medium,
  },
});
