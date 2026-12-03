import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { ModalSheet } from '@/components/ModalSheet';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

// How the flashcards work, in three pictures (the web's SpacingIntro): memory
// fades; a look at the right moment lifts it back; each look makes it fade
// more slowly, so the gaps grow. Shown once before the first session and from
// "How it works".

type Slide = { title: string; text: string; reviews: number[] };

const SLIDES: Slide[] = [
  { title: 'A new word fades fast', text: 'Learn a word today and most of it is gone within a few days. That is how memory works, for everyone.', reviews: [] },
  { title: 'Unless you meet it again', text: 'Seeing the word just before you would forget it brings it all the way back, and it fades more slowly afterwards.', reviews: [60] },
  { title: 'So the gaps get longer', text: 'Tomorrow, then in four days, then in two weeks. The app picks the day for every word from how well you knew it: Again, Hard, Good or Easy.', reviews: [44, 104, 196] },
];

const W = 320;
const H = 150;
const TOP = 18;
const BASE = 126;

/** The forgetting curve: memory drops from full after each review, more slowly each time. */
function Curve({ reviews }: { reviews: number[] }) {
  const colors = useColors();
  const starts = [8, ...reviews];
  let d = '';
  starts.forEach((x0, i) => {
    const x1 = starts[i + 1] ?? W - 8;
    const slow = 1 + i * 1.6; // each review, the fall is gentler
    const drop = (x: number) => TOP + (BASE - TOP) * (1 - Math.exp(-(x - x0) / (26 * slow)));
    d += `${i ? ' L' : 'M'}${x0},${TOP}`;
    for (let x = x0 + 4; x <= x1; x += 4) d += ` L${x},${drop(x).toFixed(1)}`;
    d += ` L${x1},${drop(x1).toFixed(1)}`;
  });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="How well a word is remembered over time">
      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        remembered
      </Text>
      <Svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ aspectRatio: W / H }}>
        <Line x1={8} y1={BASE + 8} x2={W - 8} y2={BASE + 8} stroke={colors.lineStrong} strokeWidth={1.5} />
        <Line x1={8} y1={TOP} x2={W - 8} y2={TOP} stroke={colors.line} strokeWidth={1} strokeDasharray="3 5" />
        {reviews.map((x) => (
          <Line key={x} x1={x} y1={TOP} x2={x} y2={BASE + 8} stroke={colors.fillGood} strokeWidth={1.5} strokeDasharray="2 4" />
        ))}
        <Path d={d} fill="none" stroke={colors.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        {reviews.map((x) => (
          <Circle key={x} cx={x} cy={TOP} r={5} fill={colors.fillGood} stroke={colors.surface2} strokeWidth={2} />
        ))}
      </Svg>
      <Text variant="caption" weight="medium" style={{ color: colors.ink3, textAlign: 'right', marginTop: -6 }}>
        time
      </Text>
    </View>
  );
}

export function SpacingIntro({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const slide = SLIDES[at]!;
  const last = at === SLIDES.length - 1;
  return (
    <ModalSheet onClose={onClose}>
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }}>
        <Text variant="micro" style={{ color: colors.ink3, marginTop: 14 }}>
          How the words stick
        </Text>
        <View style={{ borderRadius: 16, backgroundColor: colors.surface2, padding: 12, marginTop: 10 }}>
          <Curve reviews={slide.reviews} />
        </View>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink, marginTop: 16 }}>
          {slide.title}
        </Text>
        <Text variant="body" style={{ color: colors.ink2, marginTop: 6, minHeight: 96 }}>
          {slide.text}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
          <View accessible accessibilityLabel={`Step ${at + 1} of ${SLIDES.length}`} style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
            {SLIDES.map((s, i) => (
              <View key={s.title} style={{ width: i === at ? 24 : 6, height: 6, borderRadius: 3, backgroundColor: i === at ? colors.accent : colors.lineStrong }} />
            ))}
          </View>
          {at > 0 && <Button label="Back" variant="secondary" onPress={() => setAt(at - 1)} />}
          <Button label={last ? 'Got it' : 'Next'} onPress={() => (last ? onClose() : setAt(at + 1))} />
        </View>
      </View>
    </ModalSheet>
  );
}
