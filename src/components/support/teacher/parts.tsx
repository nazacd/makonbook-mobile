import { Minus, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { Toggle } from '@/components/Toggle';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import type { SupportWindow } from '@/lib/api/support';

// What the support planner's parts share (the teacher's half of the web's
// components/support/parts): school time for the choices, the weekly hours as
// arithmetic, and the small controls a phone uses in place of typed numbers
// and times (there is no system picker here, and none is added).

const SCHOOL_OFFSET_MS = 5 * 60 * 60 * 1000;

/** Monday 1 … Sunday 7 for a "YYYY-MM-DD" date. */
export const weekdayOf = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** School time ("2026-12-07", "15:00") to an instant. */
export const fromSchool = (date: string, time: string) => new Date(Date.parse(`${date}T${time}:00Z`) - SCHOOL_OFFSET_MS).toISOString();

export const minutesOf = (hhmm: string) => {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
};
export const clockOf = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** A time of day moved by some minutes, kept inside the day. */
export const shiftClock = (hhmm: string, by: number) => clockOf(Math.max(0, Math.min(23 * 60 + 55, minutesOf(hhmm) + by)));

/** Whether a session from `time` for `minutes` on `date` sits inside one of the windows. */
export function fitsHours(hours: SupportWindow[], date: string, time: string, minutes: number): boolean {
  const day = weekdayOf(date);
  const from = minutesOf(time);
  return hours.some((w) => w.weekday === day && minutesOf(w.starts) <= from && from + minutes <= minutesOf(w.ends));
}

/** The start times every 30 minutes that fit a session of `minutes` in the day's windows. */
export function startsIn(hours: SupportWindow[], date: string, minutes: number): string[] {
  const day = weekdayOf(date);
  const out: string[] = [];
  for (const w of hours.filter((x) => x.weekday === day).sort((a, b) => a.starts.localeCompare(b.starts))) {
    for (let t = minutesOf(w.starts); t + minutes <= minutesOf(w.ends); t += 30) out.push(clockOf(t));
  }
  return out;
}

/** A field's small name over it. */
export function FieldLabel({ children }: { children: string }) {
  const colors = useColors();
  return (
    <Text variant="caption" weight="bold" style={{ color: colors.ink2 }}>
      {children}
    </Text>
  );
}

/** A whole number between two buttons (the web's number inputs): minutes by fives, seats by ones. */
export function NumberStepper({ label, value, onChange, min, max, step = 1, hint, invalid = false }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; hint?: string; invalid?: boolean }) {
  const colors = useColors();
  const move = (by: number) => onChange(Math.max(min, Math.min(max, Math.round((value + by) / step) * step)));
  const button = (by: number, icon: typeof Minus, word: string, off: boolean) => (
    <Pressable
      onPress={() => move(by)}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${word}`}
      accessibilityState={{ disabled: off }}
      style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent', opacity: off ? 0.35 : 1 })}>
      <Icon as={icon} size={18} color={colors.ink} />
    </Pressable>
  );
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 }}>
        <Text variant="callout" weight="semiBold" style={{ flex: 1, color: colors.ink }}>
          {label}
        </Text>
        {button(-step, Minus, `${step} less`, value <= min)}
        <Text accessibilityLabel={`${label}: ${value}`} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.2} style={{ minWidth: 46, textAlign: 'center', fontFamily: fonts.extraBold, fontSize: 20, lineHeight: 26, color: invalid ? colors.bad : colors.ink, fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
        {button(step, Plus, `${step} more`, value >= max)}
      </View>
      {!!hint && (
        <Text variant="footnote" style={{ color: invalid ? colors.bad : colors.ink3 }}>
          {hint}
        </Text>
      )}
    </View>
  );
}

/** A small outlined button for a step in time: "+5 min" to the eye, "5 minutes later" read aloud. */
export function Nudge({ text, label, onPress, disabled = false }: { text: string; label: string; onPress: () => void; disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ flex: 1, minHeight: 44, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent', opacity: disabled ? 0.35 : 1 })}>
      <Text variant="footnote" weight="bold" maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </Pressable>
  );
}

/** A time of day set without typing: the time large, an hour or five minutes either way. */
export function ClockSetter({ label, value, onChange, invalid = false }: { label: string; value: string; onChange: (hhmm: string) => void; invalid?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }} accessible accessibilityLabel={`${label}: ${value}`}>
        <FieldLabel>{label}</FieldLabel>
        <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 24, lineHeight: 30, color: invalid ? colors.bad : colors.ink, fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Nudge text="−1 h" label={`${label}: an hour earlier`} onPress={() => onChange(shiftClock(value, -60))} />
        <Nudge text="−5 min" label={`${label}: 5 minutes earlier`} onPress={() => onChange(shiftClock(value, -5))} />
        <Nudge text="+5 min" label={`${label}: 5 minutes later`} onPress={() => onChange(shiftClock(value, 5))} />
        <Nudge text="+1 h" label={`${label}: an hour later`} onPress={() => onChange(shiftClock(value, 60))} />
      </View>
    </View>
  );
}

/** On or off, as a row with the platform's switch at its end (the web's Toggle pill). */
export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <Text variant="callout" weight="semiBold" style={{ flex: 1, color: colors.ink }}>
        {label}
      </Text>
      <Toggle value={value} onChange={onChange} />
    </Pressable>
  );
}
