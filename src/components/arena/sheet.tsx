import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModalSheet } from '@/components/ModalSheet';
import { fonts } from '@/design/typography';

import { ArIconBtn, Serif } from './parts';
import { useArena } from './theme';

// The Arena's sheet and its text field, in its look. A sheet is a short side
// task over an Arena screen (a match's settings, a report, a new cup): it
// rises from the bottom, stays above the keyboard, and closes by its cross,
// its backdrop or the system's back.

export function ArSheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; /** Pinned under what scrolls: the sheet's one action. */ footer?: ReactNode }) {
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  return (
    <ModalSheet onClose={onClose} backgroundColor={c.surface} maxHeight="92%" paddingBottom={Math.max(insets.bottom, 12) + 8}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 20, paddingRight: 10, paddingTop: 6, paddingBottom: 8 }}>
        <View style={{ flex: 1 }} accessibilityRole="header">
          <Serif size={22} numberOfLines={1}>
            {title}
          </Serif>
        </View>
        <ArIconBtn icon={X} label="Close" onPress={onClose} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>
        {children}
      </ScrollView>
      {!!footer && <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>{footer}</View>}
    </ModalSheet>
  );
}

/** A text field in the Arena's look (44 tall; `multiline` grows). */
export function ArField({ style, ...props }: TextInputProps) {
  const { c, theme } = useArena();
  return (
    <TextInput
      placeholderTextColor={c.soft}
      keyboardAppearance={theme}
      selectionColor={c.brand}
      maxFontSizeMultiplier={1.3}
      {...props}
      style={[{ minHeight: 44, borderRadius: 6, borderWidth: 1, borderColor: c.line, backgroundColor: c.canvas, paddingHorizontal: 12, paddingVertical: props.multiline ? 10 : 0, fontFamily: fonts.medium, fontSize: 15, color: c.ink }, style]}
    />
  );
}
