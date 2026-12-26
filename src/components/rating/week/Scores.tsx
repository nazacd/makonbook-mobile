import { Sparkles } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { WORDS } from '@/components/rating/teacher/draft';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { points, type Criterion } from '@/lib/api/rating';
import type { Cell } from '@/lib/rating/week';

export const SCORES = [0, 1, 2, 3, 4, 5];

/**
 * One of the five things: 0 to 5 as six large buttons. A score the teacher
 * chose is filled; one the app proposes (a suggestion, or the score for
 * everyone) is only tinted and outlined, with where it comes from beside the
 * name. `ask`: Next was pressed and this one is still empty.
 */
export function ScoreRow({ criterion: c, cell, reason, last, ask, tight = false, onScore }: { criterion: Criterion; cell: Cell; /** Why a score is suggested, whether or not it was kept. */ reason: string | null; /** Last week's score. */ last: number | null; ask: boolean; /** On a short phone. */ tight?: boolean; onScore: (score: number) => void }) {
  const colors = useColors();
  const word = WORDS[c].label;
  const proposed = cell?.from === 'suggested' || cell?.from === 'everyone';
  const beside = cell == null ? (ask ? 'Choose a score' : 'No suggestion') : cell.from === 'everyone' ? 'For everyone' : cell.from === 'suggested' ? reason : null;
  const tone = cell == null ? (ask ? colors.bad : colors.watch) : colors.accent;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={`${word}${beside ? `. ${proposed ? 'Suggested: ' : ''}${beside}` : ''}${last != null ? `. Last week ${points(last)}` : ''}`} style={{ gap: tight ? 3 : 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, minHeight: 20 }}>
        <Text variant="subhead" weight="bold" maxFontSizeMultiplier={1.2} style={{ color: colors.ink }}>
          {word}
        </Text>
        {last != null && (
          <Text variant="caption" maxFontSizeMultiplier={1.2} style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
            last week {points(last)}
          </Text>
        )}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
          {proposed && <Icon as={Sparkles} size={12} color={tone} />}
          {beside && (
            <Text variant="caption" weight="semiBold" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: tone, flexShrink: 1 }}>
              {beside}
            </Text>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {SCORES.map((n) => (
          <ScoreButton key={n} n={n} label={`${word}, ${n} of 5`} chosen={cell?.score === n} proposed={proposed} ask={ask && cell == null} tight={tight} onPress={() => onScore(n)} />
        ))}
      </View>
    </View>
  );
}

export function ScoreButton({ n, label, chosen, proposed = false, ask = false, tight = false, onPress }: { n: number; label: string; chosen: boolean; proposed?: boolean; ask?: boolean; tight?: boolean; onPress: () => void }) {
  const colors = useColors();
  const solid = chosen && !proposed;
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen }}
      accessibilityLabel={`${label}${chosen && proposed ? ', suggested' : ''}`}
      style={({ pressed }) => ({
        flex: 1,
        height: tight ? 44 : 48,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: chosen && proposed ? 2 : 1,
        borderStyle: chosen && proposed ? 'dashed' : 'solid',
        borderColor: chosen ? (solid ? colors.primary : colors.accent) : ask ? colors.bad : colors.line,
        backgroundColor: solid ? colors.primary : chosen ? colors.accentTint : pressed ? colors.surface2 : colors.surface,
      })}>
      <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 19, lineHeight: 24, color: solid ? colors.onPrimary : chosen ? colors.accent : colors.ink2, fontVariant: ['tabular-nums'] }}>
        {n}
      </Text>
    </Pressable>
  );
}
