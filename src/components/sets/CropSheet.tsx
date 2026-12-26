import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { cropFigure, usePage } from '@/lib/api/sets';
import type { QuestionSaved, SetQuestion } from '@/lib/sets/types';

/** A cut smaller than this part of the page is a slip of the finger. */
const LEAST = 0.03;
type Part = { x0: number; y0: number; x1: number; y1: number };

/** Cuts a question's picture out of the PDF's page again: draw a box around it with one finger. */
export function CropSheet({ set, q, figure, onSaved, onClose }: { set: string; q: SetQuestion; /** The picture to replace; null adds one. */ figure: string | null; onSaved: (r: QuestionSaved) => void; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(q.page ?? 1);
  const [part, setPart] = useState<Part | null>(null);
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  const data = usePage(set, page);
  const image = data.data?.image;
  const box = useSharedValue({ x0: 0, y0: 0, x1: 0, y1: 0 });
  const save = useMutation({
    mutationFn: (p: Part) => cropFigure(set, q.id, { key: figure, page, ...p }),
    onSuccess: (r) => {
      haptics.success();
      onSaved(r);
    },
    onError: () => haptics.error(),
  });

  // The page as large as the sheet has room for.
  const scale = image && room ? Math.min(room.width / image.width, room.height / image.height) : 0;
  const w = image ? image.width * scale : 0;
  const h = image ? image.height * scale : 0;

  const done = (p: Part) => {
    const ok = p.x1 - p.x0 >= LEAST && p.y1 - p.y0 >= LEAST;
    setPart(ok ? p : null);
    if (ok) haptics.selection();
    else box.set({ x0: 0, y0: 0, x1: 0, y1: 0 });
  };
  const pan = Gesture.Pan()
    .minDistance(4)
    .onUpdate((e) => {
      const at = (v: number, most: number) => Math.min(1, Math.max(0, v / most));
      const ax = at(e.x - e.translationX, w);
      const ay = at(e.y - e.translationY, h);
      const bx = at(e.x, w);
      const by = at(e.y, h);
      box.set({ x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) });
    })
    .onEnd(() => {
      scheduleOnRN(done, box.get());
    });
  const drawn = useAnimatedStyle(() => {
    const b = box.get();
    return { left: b.x0 * w, top: b.y0 * h, width: (b.x1 - b.x0) * w, height: (b.y1 - b.y0) * h, opacity: b.x1 > b.x0 ? 1 : 0 };
  });
  const go = (to: number) => {
    setPage(to);
    setPart(null);
    box.set({ x0: 0, y0: 0, x1: 0, y1: 0 });
  };
  const pages = data.data?.pages ?? page;

  return (
    <ModalSheet onClose={onClose} height="94%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
      {/* An Android Modal is a window of its own: gestures need their root in it. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 4 }}>
          <View style={{ flex: 1 }}>
            <Text variant="title3" accessibilityRole="header" style={{ color: colors.title }}>
              Cut out the picture
            </Text>
            <Text variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.ink2 }}>
              {part ? 'Draw again if it isn’t right.' : 'Draw a box around it with your finger.'}
            </Text>
          </View>
          {pages > 1 && (
            <>
              <Turn icon={ChevronLeft} label="The page before" disabled={page <= 1} onPress={() => go(page - 1)} />
              <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                {page}/{pages}
              </Text>
              <Turn icon={ChevronRight} label="The next page" disabled={page >= pages} onPress={() => go(page + 1)} />
            </>
          )}
        </View>
        <View style={{ flex: 1, marginHorizontal: 12, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setRoom({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
          {image && w > 0 ? (
            <GestureDetector gesture={pan}>
              <View accessible accessibilityLabel="The page. Draw a box around the picture." style={{ width: w, height: h, backgroundColor: '#ffffff', borderRadius: 4, overflow: 'hidden' }}>
                <View pointerEvents="none">
                  <Image source={{ uri: image.url }} style={{ width: w, height: h }} contentFit="fill" />
                </View>
                <Animated.View pointerEvents="none" style={[{ position: 'absolute', borderWidth: 2.5, borderColor: '#3E008E', backgroundColor: 'rgba(62,0,142,0.12)', borderRadius: 3 }, drawn]} />
              </View>
            </GestureDetector>
          ) : data.isError ? (
            <Notice tone="error" message={describeError(data.error)} />
          ) : (
            <Skeleton height={360} radius={8} />
          )}
        </View>
        <View style={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
          {save.isError && <Notice tone="error" message={describeError(save.error)} />}
          <Button label="Use this part" onPress={() => part && save.mutate(part)} disabled={!part} loading={save.isPending} />
          <Button label="Cancel" variant="plain" onPress={onClose} />
        </View>
      </GestureHandlerRootView>
    </ModalSheet>
  );
}

function Turn({ icon, label, disabled, onPress }: { icon: typeof ChevronLeft; label: string; disabled: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
      <Icon as={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}
