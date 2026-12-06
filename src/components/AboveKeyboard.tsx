import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View } from 'react-native';

/**
 * Fills its place and shrinks to stay above the keyboard, so a footer with the
 * form's button rides on top of the keys and the fields scroll in what is left.
 * Android no longer resizes the window for the keyboard (edge to edge), and
 * React Native's own view measures itself against its parent, not the screen:
 * the distance from the top of the window (a navigation bar or modal gap above)
 * is measured both on layout and right before the keyboard rises (after any
 * modal or push transition has settled).
 */
export function AboveKeyboard({ children }: { children: ReactNode }) {
  const ref = useRef<View>(null);
  const [top, setTop] = useState(0);
  const measure = () => ref.current?.measureInWindow((_x, y) => setTop(y));

  useEffect(() => {
    const sub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', measure);
    return () => sub.remove();
  }, []);

  return (
    <View ref={ref} style={{ flex: 1 }} onLayout={measure}>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}
