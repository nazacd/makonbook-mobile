import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, LayoutAnimation, Platform, View, type KeyboardEvent } from 'react-native';

/**
 * Fills its place and keeps what is in it above the keyboard: the chat's
 * message box rides on the keys and the messages take what is left.
 *
 * It lifts by exactly as much as the keyboard covers of it, measured on the
 * screen (where its own bottom edge is against the keyboard's top), a moment
 * after the keyboard says it is coming. So it works as a whole screen's body
 * (covered by the whole keyboard, less whatever is under it) and inside a
 * sheet that already moves above the keyboard by itself (components/ModalSheet:
 * by then nothing of it is covered, and it lifts by nothing). React Native's
 * own KeyboardAvoidingView measures against its parent, not the screen, and
 * two of them, one inside the other, both make room.
 *
 * `off` leaves the keyboard alone (while a sheet over the chat has it).
 */
export function AboveKeys({ children, off = false }: { children: ReactNode; off?: boolean }) {
  const view = useRef<View>(null);
  const again = useRef<() => void>(() => {});
  const [lift, setLift] = useState(0);

  useEffect(() => {
    /** The keyboard's top edge on the screen, while it is up. */
    let keysTop: number | null = Keyboard.isVisible() ? (Keyboard.metrics()?.screenY ?? null) : null;
    /** The lift as last set. */
    let now = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const set = (next: number, e?: KeyboardEvent) => {
      if (next === now) return;
      now = next;
      // iOS says how its keyboard moves: the box moves with it. Android's is already up.
      if (e && Platform.OS === 'ios' && e.duration > 10) LayoutAnimation.configureNext({ duration: e.duration, update: { duration: e.duration, type: LayoutAnimation.Types[e.easing] ?? 'keyboard' } });
      setLift(next);
    };
    const measure = (e?: KeyboardEvent) => {
      if (keysTop == null) return set(0, e);
      const top = keysTop;
      view.current?.measureInWindow((_x, y, _w, height) => {
        // The keyboard may have gone while this was measured.
        if (keysTop === top) set(Math.max(0, Math.round(y + height - top)), e);
      });
    };
    const later = (ms: number, e?: KeyboardEvent) => {
      const t = setTimeout(() => {
        timers.delete(t);
        measure(e);
      }, ms);
      timers.add(t);
    };
    const up = (e: KeyboardEvent) => {
      keysTop = e.endCoordinates.screenY;
      // Two frames on: a sheet around this has taken its own room by then.
      later(34, e);
      // And once everything has settled.
      later((Platform.OS === 'ios' ? e.duration : 0) + 200);
    };
    const down = (e: KeyboardEvent) => {
      keysTop = null;
      set(0, e);
    };

    again.current = () => measure();
    if (keysTop != null) later(34);
    const subs = Platform.OS === 'ios' ? [Keyboard.addListener('keyboardWillShow', up), Keyboard.addListener('keyboardWillHide', down)] : [Keyboard.addListener('keyboardDidShow', up), Keyboard.addListener('keyboardDidHide', down)];
    return () => {
      subs.forEach((s) => s.remove());
      timers.forEach((t) => clearTimeout(t));
      again.current = () => {};
    };
  }, []);

  return (
    <View ref={view} onLayout={() => again.current()} style={{ flex: 1, paddingBottom: off ? 0 : lift }}>
      {children}
    </View>
  );
}
