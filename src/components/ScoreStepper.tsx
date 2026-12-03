import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';

// A score set by tens: a section's (200 to 800) or a total (400 to 1600). A
// press moves it one step; holding a button keeps stepping until it is let go.
export function ScoreStepper({ label, value, onChange, min = 200, max = 800, size = 28 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; /** The figure's size. */ size?: number }) {
  const colors = useColors();
  const held = useRef<ReturnType<typeof setInterval> | null>(null);
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const stop = () => {
    if (held.current) clearInterval(held.current);
    held.current = null;
  };
  useEffect(() => stop, []);
  const step = (by: number) => onChange(Math.max(min, Math.min(max, Math.round((latest.current + by) / 10) * 10)));
  const hold = (by: number) => {
    stop();
    held.current = setInterval(() => step(by), 90);
  };
  const button = (by: number, icon: typeof Minus, name: string) => (
    <Pressable
      onPress={() => step(by)}
      onLongPress={() => hold(by)}
      onPressOut={stop}
      delayLongPress={350}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${name}`}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
      <Icon as={icon} size={18} color={colors.ink} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 60 }}>
      <Text variant="callout" weight="semiBold" style={{ flex: 1, color: colors.ink2 }}>
        {label}
      </Text>
      {button(-10, Minus, '10 less')}
      <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.2} style={{ minWidth: size * 2.4, textAlign: 'center', fontFamily: fonts.extraBold, fontSize: size, lineHeight: Math.round(size * 1.2), letterSpacing: -0.03 * size, color: colors.ink, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      {button(10, Plus, '10 more')}
    </View>
  );
}
