import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, View, type DimensionValue } from 'react-native';

import { useColors } from '@/design/colors';

/**
 * A short side task over the screen it belongs to: a sheet that rises from the
 * bottom inside the screen (an RN Modal, not a route), with a dimmed backdrop
 * that closes it and a grabber. It stays above the keyboard: a Modal is a
 * window of its own, which Android doesn't resize when the keyboard comes up,
 * so without this a field at the bottom of the sheet ends up behind the keys.
 * The content brings its own padding (and the bottom inset).
 */
export function ModalSheet({ onClose, maxHeight = '85%', children }: { onClose: () => void; maxHeight?: DimensionValue; children: ReactNode }) {
  const colors = useColors();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ maxHeight, backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong }} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
