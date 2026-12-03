import { Check, Undo2, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';

// One answer choice on a test screen: a lettered circle and the choice. The
// whole row chooses it. In cross-out mode a button at its end strikes it out
// (and brings it back). Once checked, the right one turns green and a wrong
// pick red, each with its mark, so colour is never the only sign. The chosen
// one is the test screens' blue, as on the real exam.

type ChoiceProps = {
  letter: string;
  content: ReactNode;
  selected: boolean;
  eliminated?: boolean;
  /** Cross-out mode: shows the strike-out button. */
  crossOut?: boolean;
  /** Checked or handed in: nothing can be changed. */
  locked?: boolean;
  result?: 'right' | 'wrong';
  onSelect?: () => void;
  onToggleEliminate?: () => void;
};

export function Choice({ letter, content, selected, eliminated = false, crossOut = false, locked = false, result, onSelect, onToggleEliminate }: ChoiceProps) {
  const colors = useColors();
  const edge = result === 'right' ? colors.good : result === 'wrong' ? colors.bad : selected ? colors.engine : colors.lineStrong;
  const fill = result === 'right' ? colors.goodTint : result === 'wrong' ? colors.badTint : selected ? withAlpha(colors.engine, 0.1) : colors.paper;
  const dot = result === 'right' ? colors.good : result === 'wrong' ? colors.bad : selected ? colors.engine : 'transparent';
  const onDot = result ? colors.paper : selected ? colors.onEngine : colors.ink;
  const state = result === 'right' ? ', the right answer' : result === 'wrong' ? ', your answer, wrong' : eliminated ? ', struck out' : '';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Tappable
        onPress={locked || eliminated ? undefined : onSelect}
        disabled={locked || eliminated}
        radius={12}
        pressedScale={0.985}
        style={{ flex: 1 }}
        surfaceStyle={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: selected || result ? 2 : 1, borderColor: edge, backgroundColor: fill }}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled: locked || eliminated }}
        accessibilityLabel={`Choice ${letter}${state}`}>
        <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: dot === 'transparent' ? 1.5 : 0, borderColor: colors.ink2, backgroundColor: dot, opacity: eliminated ? 0.4 : 1 }}>
          {result ? <Icon as={result === 'right' ? Check : X} size={16} color={onDot} strokeWidth={3} /> : <Text variant="subhead" weight="bold" style={{ color: onDot }}>{letter}</Text>}
        </View>
        <View style={{ flex: 1, opacity: eliminated ? 0.4 : 1 }}>{content}</View>
        {eliminated && <View pointerEvents="none" style={{ position: 'absolute', left: 8, right: 8, top: '50%', height: 2, backgroundColor: colors.ink2 }} />}
      </Tappable>
      {crossOut && !locked && (
        <Pressable
          onPress={onToggleEliminate}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={eliminated ? `Bring back choice ${letter}` : `Strike out choice ${letter}`}
          style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.paper2 : 'transparent' })}>
          {eliminated ? (
            <Icon as={Undo2} size={16} color={colors.ink2} />
          ) : (
            <Text variant="caption" weight="bold" style={{ color: colors.ink2, textDecorationLine: 'line-through' }}>
              {letter}
            </Text>
          )}
        </Pressable>
      )}
    </View>
  );
}
