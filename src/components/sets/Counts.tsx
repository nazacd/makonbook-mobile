import { View } from 'react-native';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import type { SetQuestion } from '@/lib/sets/types';

/** Under a typed answer, for its teacher: what will be marked right, so that one that would be read wrongly (2,125 as 2125) is seen before students meet it. */
export function Counts({ counts }: { counts: SetQuestion['counts'] | undefined }) {
  const colors = useColors();
  if (!counts || (counts.examples.length === 0 && !counts.note)) return null;
  return (
    <View accessible style={{ borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
      {counts.examples.length > 0 && (
        <>
          <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
            Marked right
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {counts.examples.map((x) => (
              <View key={x} style={{ borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {x}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
      {!!counts.note && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {counts.note}
        </Text>
      )}
    </View>
  );
}
