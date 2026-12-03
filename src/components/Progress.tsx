import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useColors, type Palette } from '@/design/colors';

type Fill = 'primary' | 'fillGood' | 'fillWatch' | 'fillBad' | 'teal' | 'violet' | 'green' | 'amber' | 'blue' | 'pink' | 'orange';

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A thin bar: how far along, from 0 to 1. Announced as a percentage. */
export function ProgressBar({ value, fill = 'primary', height = 6, accessibilityLabel }: { value: number; fill?: Fill; height?: number; accessibilityLabel?: string }) {
  const colors = useColors();
  const part = clamp(value);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: colors.track, overflow: 'hidden' }}>
      <View style={{ width: `${part * 100}%`, height, borderRadius: height / 2, backgroundColor: colors[fill as keyof Palette] }} />
    </View>
  );
}

/** A ring around a figure: the same as the bar, where there is room for a number inside. */
export function ProgressRing({
  value,
  size = 72,
  stroke = 6,
  fill = 'primary',
  accessibilityLabel,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  fill?: Fill;
  accessibilityLabel?: string;
  /** Centred inside the ring. */
  children?: ReactNode;
}) {
  const colors = useColors();
  const part = clamp(value);
  const r = (size - stroke) / 2;
  const around = 2 * Math.PI * r;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100) }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
        {part > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors[fill as keyof Palette]}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${around * part} ${around}`}
            fill="none"
            // Start at twelve o'clock.
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      {children}
    </View>
  );
}
