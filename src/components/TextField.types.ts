import type { Ref } from 'react';
import type { TextInput, TextInputProps } from 'react-native';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor' | 'secureTextEntry'> & {
  label: string;
  /** Shown under the field, in place of the hint. */
  error?: string | null;
  hint?: string;
  /** A password field, with a Show/Hide control. */
  secure?: boolean;
  /** Shown before the text, inside the field (e.g. "@" for a username). */
  prefix?: string;
  /** Android: the surface the field sits on, so its label can cut the outline. The canvas by default. */
  on?: 'bg' | 'surface' | 'tone1' | 'tone2';
  ref?: Ref<TextInput>;
};
