import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { ModalSafeAreaProps } from './ModalSafeArea.types';

// iOS shows a full-screen modal route and a <Modal> in a view controller of
// their own, outside the view of the app's one SafeAreaProvider. A SafeAreaView
// that finds no provider above it natively reads its own insets once, as it is
// mounted, and never hears them change (react-native-safe-area-context's
// RNCSafeAreaViewComponentView): a test opened from a screen that was itself in
// a sheet kept a top inset of 0 and drew its bar under the status bar, and the
// picture viewer's close button sat beside the battery. The library asks for a
// provider at the root of every modal; this is it.
export function ModalSafeArea({ children }: ModalSafeAreaProps) {
  return <SafeAreaProvider>{children}</SafeAreaProvider>;
}
