import { useState } from 'react';
import { ScrollView } from 'react-native';

import type { SheetScrollProps } from './SheetScroll.types';

// The scroll view of a form sheet (useFormSheetOptions). Android's bottom sheet
// (Material's BottomSheetBehavior) leaves a touch inside its scroll view to
// nested scrolling, and that needs two things from the scroll view:
//
// 1. `nestedScrollEnabled`. Without it the sheet takes every drag itself, so a
//    list that was scrolled can't be scrolled back: pulling down moves the sheet.
// 2. Something to scroll. android.widget.ScrollView doesn't take a drag from its
//    children while its content fits ("Don't try to intercept touch if we can't
//    scroll anyway"), and every React Native view keeps the touch it was given,
//    so no nested scroll starts and the sheet stays where it is: a short sheet
//    resting at its lower detent, with its last rows under the screen's edge,
//    could only be pulled up by its title. The content is kept one dp taller
//    than the view, which is enough for the scroll view to take the drag and
//    hand it to the sheet.
export function SheetScroll({ contentContainerStyle, onLayout, ...props }: SheetScrollProps) {
  const [height, setHeight] = useState(0);
  return (
    <ScrollView
      {...props}
      nestedScrollEnabled
      onLayout={(e) => {
        setHeight(e.nativeEvent.layout.height);
        onLayout?.(e);
      }}
      contentContainerStyle={[contentContainerStyle, height > 0 && { minHeight: height + 1 }]}
    />
  );
}
