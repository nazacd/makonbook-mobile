import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { X } from 'lucide-react-native';
import { Icon } from '@/components/Icon';
import { ModalSafeArea } from '@/components/ModalSafeArea';

type ImageViewerModalProps = {
  visible: boolean;
  source?: number | { uri: string } | null;
  /** An SVG drawing as text (the Foundation course's figures), shown on white in place of a picture. */
  svg?: string | null;
  /** What the picture shows, for a screen reader. */
  label?: string;
  onClose: () => void;
};

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

export function ImageViewerModal({ visible, source, svg, label, onClose }: ImageViewerModalProps) {
  const { width, height } = useWindowDimensions();

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  const pinchGesture = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = clamp(savedScale.value * event.scale, MIN_SCALE, MAX_SCALE);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1) {
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      }
    });

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      if (savedScale.value <= 1) return;
      const maxTranslateX = ((savedScale.value - 1) * width) / 2;
      const maxTranslateY = ((savedScale.value - 1) * height) / 2;
      translateX.value = clamp(savedTranslateX.value + event.translationX, -maxTranslateX, maxTranslateX);
      translateY.value = clamp(savedTranslateY.value + event.translationY, -maxTranslateY, maxTranslateY);
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1) {
        scale.value = withTiming(1);
        savedScale.value = 1;
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      } else {
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        savedScale.value = DOUBLE_TAP_SCALE;
      }
    });

  const composedGesture = Gesture.Simultaneous(doubleTapGesture, Gesture.Simultaneous(pinchGesture, panGesture));

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }, { scale: scale.value }],
  }));

  if (!visible || (!source && !svg)) return null;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <ModalSafeArea>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <View className="flex-1 bg-black">
            <GestureDetector gesture={composedGesture}>
              <Animated.View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                {svg ? (
                  <Animated.View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ width: width - 24, height: height * 0.7, borderRadius: 16, backgroundColor: '#ffffff', padding: 12 }, animatedStyle]}>
                    <SvgXml xml={svg} width="100%" height="100%" />
                  </Animated.View>
                ) : (
                  <Animated.Image
                    source={source!}
                    accessibilityLabel={label}
                    style={[{ width, height: height * 0.85 }, animatedStyle]}
                    resizeMode="contain"
                  />
                )}
              </Animated.View>
            </GestureDetector>

            <SafeAreaView style={{ position: 'absolute', top: 0, right: 0 }}>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close the picture"
                hitSlop={10}
                className="m-3 h-11 w-11 items-center justify-center rounded-full bg-black/50">
                <Icon as={X} size={18} color="#ffffff" strokeWidth={2.25} />
              </Pressable>
            </SafeAreaView>
          </View>
        </GestureHandlerRootView>
      </ModalSafeArea>
    </Modal>
  );
}
