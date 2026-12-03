import { BookOpenText, Check, Flag, Flame, Minus, Play, Sparkles, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { ProgressBar, ProgressRing } from '@/components/Progress';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

// The pictures on the first run's slides: small drawings of the app's own
// screens, made of the app's own pieces so they follow the theme. Decoration:
// the slide's words say what they show.

function Frame({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: '100%', maxWidth: 340, height: 232, alignSelf: 'center', borderRadius: 24, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, overflow: 'hidden' }}>
      {children}
    </View>
  );
}

function Line({ width, strong = false }: { width: number | `${number}%`; strong?: boolean }) {
  const colors = useColors();
  return <View style={{ width, height: 8, borderRadius: 4, backgroundColor: strong ? colors.lineStrong : colors.track }} />;
}

/** The road: stops on a winding path, the next one lit, a flag at the top. */
export function JourneyArt() {
  const colors = useColors();
  // A stop centred on a point of the path, its name under it.
  const stop = (x: number, y: number, bg: string, icon: ReactNode, label: string) => (
    <View style={{ position: 'absolute', left: x - 50, top: y - 20, width: 100, alignItems: 'center', gap: 4 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: 3, borderColor: colors.surface }}>{icon}</View>
      <View style={{ borderRadius: 8, backgroundColor: colors.surface2, paddingHorizontal: 8, paddingVertical: 3 }}>
        <Text variant="caption" style={{ color: colors.ink2 }}>
          {label}
        </Text>
      </View>
    </View>
  );
  return (
    <Frame>
      {/* One box for the path and its stops, so they share coordinates. */}
      <View style={{ width: 300, height: 200, alignSelf: 'center' }}>
        <Svg width={300} height={200} viewBox="0 0 300 200" style={{ position: 'absolute' }}>
          <Path d="M40 150 C 115 150, 105 95, 165 95 S 185 34, 258 34" stroke={colors.track} strokeWidth={14} strokeLinecap="round" fill="none" />
          <Path d="M40 150 C 115 150, 105 95, 165 95" stroke={colors.good} strokeWidth={14} strokeLinecap="round" fill="none" />
        </Svg>
        {stop(40, 150, colors.good, <Icon as={Check} size={20} color="#ffffff" strokeWidth={3} />, 'Algebra')}
        {stop(165, 95, colors.primary, <Icon as={Play} size={18} color={colors.onPrimary} />, 'Geometry')}
        {stop(258, 34, colors.gold, <Icon as={Flag} size={18} color="#3a2a00" />, 'Your dream')}
      </View>
    </Frame>
  );
}

/** A result: the score in a ring, right, wrong and blank counted, and answers explained. */
export function ResultArt() {
  const colors = useColors();
  const count = (icon: ReactNode, n: string, bg: string) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 4, borderRadius: 14, backgroundColor: colors.surface2, paddingVertical: 10 }}>
      <View style={{ width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>{icon}</View>
      <Text variant="callout" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
        {n}
      </Text>
    </View>
  );
  return (
    <Frame>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 16, backgroundColor: colors.accentTint, padding: 12 }}>
        <ProgressRing value={0.86} size={60} stroke={6}>
          <Text variant="footnote" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
            1380
          </Text>
        </ProgressRing>
        <View style={{ flex: 1, gap: 8 }}>
          <Line width="90%" strong />
          <Line width="55%" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {count(<Icon as={Check} size={16} color="#ffffff" strokeWidth={3} />, '44', colors.good)}
        {count(<Icon as={X} size={16} color="#ffffff" strokeWidth={3} />, '8', colors.bad)}
        {count(<Icon as={Minus} size={16} color={colors.ink2} strokeWidth={3} />, '2', colors.track)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.infoTint }}>
          <Text variant="caption" style={{ color: colors.info }}>
            B
          </Text>
        </View>
        <Line width="70%" />
      </View>
    </Frame>
  );
}

/** A habit: the streak, the week, the level, today's words. */
export function HabitArt() {
  const colors = useColors();
  return (
    <Frame>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.watchTint }}>
          <Icon as={Flame} size={26} color={colors.orange} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title3" style={{ color: colors.ink }}>
            7 days
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            {[1, 1, 1, 1, 1, 0, 0].map((on, i) => (
              <View key={i} style={{ flex: 1, height: 18, borderRadius: 9, backgroundColor: on ? colors.orange : colors.track }} />
            ))}
          </View>
        </View>
      </View>
      <View style={{ gap: 6, marginTop: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon as={Sparkles} size={16} color={colors.accent} />
          <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
            Level 4
          </Text>
        </View>
        <ProgressBar value={0.62} height={8} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, borderRadius: 14, backgroundColor: colors.surface2, padding: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.englishTint }}>
          <Icon as={BookOpenText} size={18} color={colors.english} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
            20 words today
          </Text>
          <Line width="60%" />
        </View>
      </View>
    </Frame>
  );
}
