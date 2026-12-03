import { View } from 'react-native';

import { Tappable } from '@/components/Tappable';
import { TopTint } from '@/components/TopTint';
import { useColors } from '@/design/colors';

import type { CardProps } from './Card.types';

const RADIUS = 16;

// iOS: a white card on the canvas with a hairline, continuous corners and no
// shadow.
export function Card({ children, tint, onPress, accessibilityLabel, padding = 18, style }: CardProps) {
  const colors = useColors();
  const surface = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: RADIUS, borderCurve: 'continuous' as const, overflow: 'hidden' as const };
  const body = (
    <>
      {tint && <TopTint color={colors[tint]} />}
      <View style={{ padding }}>{children}</View>
    </>
  );
  if (!onPress) return <View style={[surface, style]}>{body}</View>;
  return (
    <Tappable onPress={onPress} radius={RADIUS} pressedScale={0.98} style={style} surfaceStyle={surface} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {body}
    </Tappable>
  );
}
