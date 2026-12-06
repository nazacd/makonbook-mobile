import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors, type Palette } from '@/design/colors';

// Every question of a set as a numbered cell that says how it stands. Colour
// is never the only sign: a blank cell is dashed, a wrong one has an edge, the
// current one a ring, one marked for review a dot.

export type NavState = 'blank' | 'answered' | 'right' | 'wrong';
export type NavItem = { n: number; state: NavState; marked: boolean };

const LOOK: Record<NavState, { bg: keyof Palette | null; fg: keyof Palette; edge: keyof Palette | null; dashed?: boolean }> = {
  blank: { bg: null, fg: 'ink2', edge: 'lineStrong', dashed: true },
  answered: { bg: 'accentTint', fg: 'accent', edge: null },
  right: { bg: 'goodTint', fg: 'good', edge: null },
  wrong: { bg: 'badTint', fg: 'bad', edge: 'bad' },
};
const WORD: Record<NavState, string> = { blank: 'unanswered', answered: 'answered', right: 'right', wrong: 'wrong' };

const CELL = 46;
const GAP = 10;

export function QuestionGrid({ items, current, onGo }: { items: NavItem[]; /** The question on screen, from 1. */ current: number; onGo: (n: number) => void }) {
  const colors = useColors();
  // The cells have one size, so a row seldom fills the width it is given. The
  // rows are kept as one block of whole columns in the middle (the same space
  // left and right), and a short last row still starts at the block's left.
  const [width, setWidth] = useState(0);
  const columns = Math.max(1, Math.floor((width + GAP) / (CELL + GAP)));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
      <View style={{ width: width > 0 ? columns * (CELL + GAP) - GAP : '100%', flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
        {items.map((item) => {
          const look = LOOK[item.state];
          const here = item.n === current;
          return (
            <Pressable
              key={item.n}
              onPress={() => onGo(item.n)}
              accessibilityRole="button"
              accessibilityState={{ selected: here }}
              accessibilityLabel={`Question ${item.n}, ${WORD[item.state]}${item.marked ? ', marked for review' : ''}`}
              style={({ pressed }) => ({
                width: CELL,
                height: CELL,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: look.bg ? colors[look.bg] : 'transparent',
                borderWidth: here ? 2.5 : look.edge ? 1 : 0,
                borderStyle: !here && look.dashed ? 'dashed' : 'solid',
                borderColor: here ? colors.ink : look.edge ? colors[look.edge] : 'transparent',
                opacity: pressed ? 0.7 : 1,
              })}>
              <Text variant="subhead" weight="bold" style={{ color: colors[look.fg], fontVariant: ['tabular-nums'] }}>
                {item.n}
              </Text>
              {item.marked && <View style={{ position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.fillWatch }} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** What the cells' looks mean, under the grid. */
export function GridLegend({ checked }: { /** Answers are checked one by one: cells say right or wrong. */ checked: boolean }) {
  const colors = useColors();
  const item = (state: NavState, word: string) => {
    const look = LOOK[state];
    return (
      <View key={word} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: look.bg ? colors[look.bg] : 'transparent', borderWidth: look.edge ? 1 : 0, borderStyle: look.dashed ? 'dashed' : 'solid', borderColor: look.edge ? colors[look.edge] : 'transparent' }} />
        <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
          {word}
        </Text>
      </View>
    );
  };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
      {item('blank', 'Unanswered')}
      {checked ? [item('right', 'Right'), item('wrong', 'Wrong')] : item('answered', 'Answered')}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.fillWatch }} />
        <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
          For review
        </Text>
      </View>
    </View>
  );
}
