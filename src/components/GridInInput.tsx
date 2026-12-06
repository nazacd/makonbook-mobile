import { useState } from 'react';
import { Platform, TextInput } from 'react-native';

import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';

type GridInInputProps = {
  value: string;
  onChange: (value: string) => void;
};

// A typed answer on a test screen: one line on the paper, its edge in the
// test screens' blue while it is being written in.
export function GridInInput({ value, onChange }: GridInInputProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      // Part of the timed test, which is laid out for fixed sizes.
      allowFontScaling={false}
      placeholder="A number or a fraction, like 1/2"
      placeholderTextColor={colors.ink3}
      selectionColor={colors.engine}
      autoCorrect={false}
      autoCapitalize="none"
      accessibilityLabel="Your answer"
      returnKeyType="done"
      keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default'}
      style={{ height: 52, borderRadius: 12, borderWidth: focused ? 2 : 1, borderColor: focused ? colors.engine : colors.lineStrong, backgroundColor: colors.paper, paddingHorizontal: focused ? 14 : 15, fontFamily: fonts.medium, fontSize: 17, color: colors.ink }}
    />
  );
}
