import { useId } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const HEIGHT = 108;

// A card's category colour, fading out from its top edge: the mark that tells
// one kind of card from another without colouring the whole card.
export function TopTint({ color, strength = 0.13 }: { color: string; strength?: number }) {
  const id = useId();
  return (
    <Svg pointerEvents="none" width="100%" height={HEIGHT} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={strength} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height={HEIGHT} fill={`url(#${id})`} />
    </Svg>
  );
}
