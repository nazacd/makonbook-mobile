import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { saveQuestion } from '@/lib/api/sets';
import type { QuestionSaved, SetQuestion } from '@/lib/sets/types';

import { markedError } from './words';

/**
 * Under an answer of several values: whether their order counts, changed with
 * one press (saved at once; finished work is marked again). Values with names
 * have nothing to choose. An API that doesn't say shows nothing.
 */
export function ListOrder({ set, q, onSaved, disabled }: { set: string; q: SetQuestion; onSaved: (r: QuestionSaved) => void; disabled: boolean }) {
  const colors = useColors();
  const save = useMutation({
    mutationFn: (list_order: 'any' | 'ordered') => saveQuestion(set, q.id, { list_order }),
    onSuccess: (r) => {
      haptics.success();
      onSaved(r);
    },
    onError: () => haptics.error(),
  });
  if (!q.list_order) return null;
  if (q.list_order === 'named')
    return (
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        Each value goes with its name, like x = 2; y = 3. The order doesn’t matter.
      </Text>
    );
  // The one pressed shows at once.
  const now = save.isPending ? save.variables : q.list_order;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
        Several values: does the order count?
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Does the order count?" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, opacity: save.isPending || disabled ? 0.6 : 1 }} pointerEvents={save.isPending || disabled ? 'none' : 'auto'}>
        <Chip label="Any order is right" selected={now === 'any'} onPress={() => now !== 'any' && save.mutate('any')} />
        <Chip label="Only this order" selected={now === 'ordered'} onPress={() => now !== 'ordered' && save.mutate('ordered')} />
      </View>
      {save.isError && (
        <Text variant="footnote" accessibilityRole="alert" style={{ color: colors.bad }}>
          {markedError(save.error)}
        </Text>
      )}
    </View>
  );
}
