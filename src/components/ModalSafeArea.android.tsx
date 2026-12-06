import type { ModalSafeAreaProps } from './ModalSafeArea.types';

// Android draws a modal in the app's own window, where the app's one
// SafeAreaProvider already reaches: nothing to add. (See the iOS file.)
export function ModalSafeArea({ children }: ModalSafeAreaProps) {
  return <>{children}</>;
}
