import { View } from 'react-native';

import { Tappable } from '@/components/Tappable';
import { TopTint } from '@/components/TopTint';
import { useColors } from '@/design/colors';

import type { CardProps } from './Card.types';

const RADIUS = 20;

// Android: Material 3's filled card. One tone above the canvas, no border and
// no shadow: depth comes from the tone.
export function Card({ children, tint, onPress, accessibilityLabel, padding = 18, style }: CardProps) {
  const colors = useColors();
  const surface = { backgroundColor: colors.tone1, borderRadius: RADIUS, overflow: 'hidden' as const };
  const body = (
    <>
      {tint && <TopTint color={colors[tint]} />}
      <View style={{ padding }}>{children}</View>
    </>
  );
  if (!onPress) return <View style={[surface, style]}>{body}</View>;
  return (
    <Tappable onPress={onPress} radius={RADIUS} style={style} surfaceStyle={surface} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {body}
    </Tappable>
  );
}
