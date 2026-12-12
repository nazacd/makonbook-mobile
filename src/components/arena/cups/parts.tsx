import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text as RNText } from '@/components/Text';
import { fonts } from '@/design/typography';

import { AText, Label } from '../parts';
import { useArena } from '../theme';

// The cups' small parts (the web's screens/arena/Cups.tsx).

/** "Official": a teacher's cup. */
export function OfficialBadge() {
  const { c } = useArena();
  return (
    <View style={{ borderRadius: 4, paddingHorizontal: 6, backgroundColor: c.goldPale }}>
      <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 10, lineHeight: 18, letterSpacing: 0.8, color: c.gold }}>
        OFFICIAL
      </RNText>
    </View>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 28 }}>
      <View accessibilityRole="header">
        <Label style={{ marginBottom: 4 }}>{title}</Label>
      </View>
      {children}
    </View>
  );
}

/** Being played now. The web's dot breathes; here it is still (nothing animates without end). */
export function LiveDot() {
  const { c } = useArena();
  return <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.green }} />;
}

/** A line saying there is nothing here, between two hairlines. */
export function Quiet({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useArena();
  return (
    <View style={[{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, paddingVertical: 24 }, style]}>
      <AText soft center>
        {children}
      </AText>
    </View>
  );
}

/** One choice of a few, as a chip: the chosen one in SATMAKON purple. `live` marks the round being played with a dot. */
export function Chip({ label, on, onPress, live = false, accessibilityLabel }: { label: string; on: boolean; onPress: () => void; live?: boolean; accessibilityLabel?: string }) {
  const { c } = useArena();
  return (
    <Pressable onPress={onPress} hitSlop={{ top: 2, bottom: 2 }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={accessibilityLabel ?? label} style={({ pressed }) => ({ height: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 6, borderWidth: 1, borderColor: on ? c.brandFill : c.line, backgroundColor: on ? c.brandFill : pressed ? c.surface2 : 'transparent' })}>
      {live && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: on ? c.white : c.green }} />}
      <RNText maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: 13, color: on ? c.white : c.ink }}>
        {label}
      </RNText>
    </Pressable>
  );
}

/** A quiet action in words (Review, Watch, Report this cup), with room for the finger. */
export function TextLink({ label, onPress, accessibilityLabel, color, disabled = false }: { label: string; onPress: () => void; accessibilityLabel?: string; color?: string; disabled?: boolean }) {
  const { c } = useArena();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={8} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
      {({ pressed }) => (
        <AText size={13} weight="bold" color={color ?? c.brand} style={{ opacity: pressed || disabled ? 0.6 : 1 }}>
          {label}
        </AText>
      )}
    </Pressable>
  );
}
