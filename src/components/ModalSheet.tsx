import { useEffect, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, useWindowDimensions, View, type DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { useColors } from '@/design/colors';
import { springs } from '@/design/motion';

/**
 * A short side task over the screen it belongs to: a sheet that rises from the
 * bottom inside the screen (an RN Modal, not a route), with a dimmed backdrop
 * that closes it and a grabber. The backdrop fills the whole screen behind the
 * sheet's rounded top corners and fades in place while the sheet rises on a
 * spring (or fades with Reduce Motion). It stays above the keyboard on both
 * platforms. The content brings its own padding (and the bottom inset).
 */
export function ModalSheet({
  onClose,
  maxHeight = '85%',
  height,
  backgroundColor,
  paddingBottom,
  children,
}: {
  onClose: () => void;
  maxHeight?: DimensionValue;
  height?: DimensionValue;
  backgroundColor?: string;
  paddingBottom?: number;
  children: ReactNode;
}) {
  const colors = useColors();
  const { height: screenHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(0);

  useEffect(() => {
    shown.set(withSpring(1, springs.default));
  }, [shown]);

  const backdrop = useAnimatedStyle(() => ({ opacity: shown.value }));
  const sheet = useAnimatedStyle(() =>
    reduceMotion ? { opacity: shown.value } : { transform: [{ translateY: (1 - shown.value) * screenHeight }] },
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }, backdrop]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[
            {
              maxHeight,
              height,
              backgroundColor: backgroundColor ?? colors.surface,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              borderCurve: 'continuous',
              paddingTop: 10,
              paddingBottom,
            },
            sheet,
          ]}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong }} />
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
