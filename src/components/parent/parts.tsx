import type { LucideIcon } from 'lucide-react-native';
import { CircleAlert, CircleCheck, CircleDashed, CircleMinus, Clock3 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors, type Palette } from '@/design/colors';
import { fonts } from '@/design/typography';
import type { Lang } from '@/lib/parent/i18n';
import type { LessonState } from '@/lib/parent/pages';
import { gradeWord, num, type Tone } from '@/lib/parent/words';

// Pieces of a parent's pages: large words, few of them, and a sign beside
// every colour.

export const TONE: Record<Tone, { fg: keyof Palette; bg: keyof Palette }> = {
  good: { fg: 'good', bg: 'goodTint' },
  fair: { fg: 'watch', bg: 'watchTint' },
  // Amber too, not red: something to keep an eye on, not an alarm.
  low: { fg: 'watch', bg: 'watchTint' },
  none: { fg: 'ink2', bg: 'surface2' },
};

export const STATE_LOOK: Record<LessonState, { icon: LucideIcon; tone: Tone }> = {
  planned: { icon: Clock3, tone: 'none' },
  waiting: { icon: CircleDashed, tone: 'none' },
  present: { icon: CircleCheck, tone: 'good' },
  late: { icon: Clock3, tone: 'fair' },
  absent: { icon: CircleAlert, tone: 'low' },
  not_recorded: { icon: CircleMinus, tone: 'none' },
};

export function Heading({ children, note }: { children: string; note?: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 2, marginTop: 6 }}>
      <Text variant="title2" accessibilityRole="header" style={{ color: colors.ink }}>
        {children}
      </Text>
      {note && (
        <Text variant="body" style={{ color: colors.ink2 }}>
          {note}
        </Text>
      )}
    </View>
  );
}

export function Box({ children, tone }: { children: ReactNode; /** A quiet background of its own. */ tone?: Tone }) {
  const colors = useColors();
  return <View style={{ borderRadius: 20, borderWidth: tone ? 0 : 1, borderColor: colors.line, backgroundColor: tone ? colors[TONE[tone].bg] : colors.surface, padding: 18, gap: 12 }}>{children}</View>;
}

/** A word with its sign in its colour: "✓ Keldi". */
export function Sign({ icon, text, tone, strong = false }: { icon: LucideIcon; text: string; tone: Tone; strong?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ marginTop: strong ? 1 : 2 }}>
        <Icon as={icon} size={strong ? 21 : 19} color={colors[TONE[tone].fg]} strokeWidth={2.3} />
      </View>
      <Text variant={strong ? 'title3' : 'body'} weight={strong ? undefined : 'semiBold'} style={{ flex: 1, color: tone === 'none' ? colors.ink2 : colors.ink }}>
        {text}
      </Text>
    </View>
  );
}

/** A grade out of 5 with its word; "no grade yet" in words, never a 0. */
export function Grade({ lang, grade, big = false }: { lang: Lang; grade: number | null; big?: boolean }) {
  const colors = useColors();
  const w = gradeWord(lang, grade);
  const fg = colors[TONE[w.tone].fg];
  if (grade == null)
    return (
      <Text variant="body" style={{ color: colors.ink2 }}>
        {w.word.charAt(0).toUpperCase() + w.word.slice(1)}
      </Text>
    );
  return (
    <View accessible accessibilityLabel={`${num(grade)}, ${w.word}`} style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: big ? 12 : 8 }}>
      <Text maxFontSizeMultiplier={big ? 1.2 : 1.4} style={{ fontFamily: fonts.extraBold, fontSize: big ? 52 : 22, lineHeight: big ? 58 : 28, color: fg, fontVariant: ['tabular-nums'] }}>
        {num(grade)}
      </Text>
      <Text variant={big ? 'title2' : 'body'} weight="bold" style={{ color: fg }}>
        {w.word}
      </Text>
    </View>
  );
}

/** A quiet press under a list: "Hammasini ko‘rsatish (12)". */
export function More({ label, icon, open, onPress }: { label: string; icon?: LucideIcon; open?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={open == null ? undefined : { expanded: open }} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', opacity: pressed ? 0.6 : 1 })}>
      <Text variant="body" weight="bold" style={{ color: colors.accent }}>
        {label}
      </Text>
      {icon && <Icon as={icon} size={20} color={colors.accent} />}
    </Pressable>
  );
}
