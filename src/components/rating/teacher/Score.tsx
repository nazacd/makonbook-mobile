import { Minus, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { points } from '@/lib/api/rating';

import { snap } from './draft';

// A score, 0 to 10 in halves (the web's Score: typed, or stepped by a half).
// On a phone nothing is typed: the scores teachers give most (6 to 10) are one
// tap each, and the two buttons at the ends move by a half, down to 0.

const QUICK = [6, 7, 8, 9, 10];

/** Green from 8, plain from 6, red below: the web's tones. */
export function useScoreColor() {
  const colors = useColors();
  return (value: number | null) => (value == null ? colors.ink3 : value >= 8 ? colors.good : value >= 6 ? colors.ink : colors.bad);
}

function StepButton({ icon, label, onPress }: { icon: typeof Minus; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ flex: 1, minWidth: 40, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.line : colors.surface2 })}>
      <Icon as={icon} size={18} color={colors.ink} strokeWidth={2.2} />
    </Pressable>
  );
}

/**
 * One thing to score: its name, what it is about, the score so far (or the one
 * the app suggests, greyed), and the taps that set it. Read only when
 * `disabled`: the figure alone.
 */
export function ScoreField({ label, about, name, value, placeholder, disabled = false, onChange }: { label: string; about?: string; /** Read aloud with each control: "Homework for Madina". */ name: string; value: number | null; /** Shown greyed while there is no score: what the app's attendance suggests. */ placeholder?: number; disabled?: boolean; onChange: (v: number) => void }) {
  const colors = useColors();
  const tone = useScoreColor();
  // The first press of either end gives the suggested score, or 8; after that each moves by a half.
  const step = (by: number) => onChange(snap((value ?? placeholder ?? 8) + (value == null ? 0 : by)));
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessible accessibilityLabel={`${name}: ${value != null ? points(value) : placeholder != null ? `no score yet, ${points(placeholder)} suggested` : 'no score yet'}`}>
        <View style={{ flex: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {label}
          </Text>
          {!!about && (
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {about}
            </Text>
          )}
        </View>
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 24, lineHeight: 30, minWidth: 44, textAlign: 'right', color: tone(value), fontVariant: ['tabular-nums'] }}>
          {value != null ? points(value) : placeholder != null ? points(placeholder) : '–'}
        </Text>
      </View>
      {!disabled && (
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <StepButton icon={Minus} label={`Half less: ${name}`} onPress={() => step(-0.5)} />
          {QUICK.map((n) => {
            const on = value === n;
            return (
              <Pressable
                key={n}
                onPress={() => onChange(n)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${name}: ${n}`}
                style={({ pressed }) => ({ flex: 1, minWidth: 40, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.accentTint : pressed ? colors.surface2 : colors.surface })}>
                <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: on ? colors.accent : colors.ink, fontVariant: ['tabular-nums'] }}>
                  {n}
                </Text>
              </Pressable>
            );
          })}
          <StepButton icon={Plus} label={`Half more: ${name}`} onPress={() => step(0.5)} />
        </View>
      )}
    </View>
  );
}

/** A score between two buttons, a half a press: the one the empty rows are filled with. */
export function HalfStepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const colors = useColors();
  const button = (by: number, icon: typeof Minus, word: string) => (
    <Pressable onPress={() => onChange(snap(value + by))} accessibilityRole="button" accessibilityLabel={`${word}: ${label}`} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.line : 'transparent' })}>
      <Icon as={icon} size={16} color={colors.ink} strokeWidth={2.2} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, overflow: 'hidden' }}>
      {button(-0.5, Minus, 'Half less')}
      <Text accessibilityLabel={`${label}: ${points(value)}`} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.2} style={{ minWidth: 34, textAlign: 'center', fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.ink, fontVariant: ['tabular-nums'] }}>
        {points(value)}
      </Text>
      {button(0.5, Plus, 'Half more')}
    </View>
  );
}
