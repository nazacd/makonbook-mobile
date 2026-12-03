import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

/**
 * Fills its place and shrinks to stay above the keyboard, so a footer with the
 * form's button rides on top of the keys and the fields scroll in what is left.
 * Android no longer resizes the window for the keyboard (edge to edge), and
 * React Native's own view measures itself against its parent, not the screen:
 * the distance from the top of the window (a navigation bar above) is measured
 * here and handed to it.
 */
export function AboveKeyboard({ children }: { children: ReactNode }) {
  const ref = useRef<View>(null);
  const [top, setTop] = useState(0);
  return (
    <View ref={ref} style={{ flex: 1 }} onLayout={() => ref.current?.measureInWindow((_x, y) => setTop(y))}>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}
