import { Undo2 } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ModalSheet } from '@/components/ModalSheet';
import { WORDS } from '@/components/rating/teacher/draft';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { CRITERIA, type Criterion } from '@/lib/api/rating';
import type { GroupDraft } from '@/lib/rating/week';

import { ScoreButton, SCORES } from './Scores';
import { students } from './words';

/** One score for the whole group: it is put on the cards not rated yet, to be passed one by one like any other; nothing is saved here. */
export function EveryoneSheet({ draft, left, onScore, onUndo, onClose }: { draft: GroupDraft; left: number; onScore: (c: Criterion, score: number) => void; onUndo: () => void; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ModalSheet onClose={onClose} maxHeight="92%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 12 }}>
        <View style={{ gap: 4 }}>
          <Text variant="title2" accessibilityRole="header" style={{ color: colors.title }}>
            The same for everyone
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Puts a score on the cards of the {students(left)} not rated yet. Then go through them and change the ones that differ: each is saved only when you pass it.
          </Text>
        </View>
        {CRITERIA.map((c) => (
          <View key={c} accessibilityRole="radiogroup" accessibilityLabel={`${WORDS[c].label} for everyone`} style={{ gap: 5 }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              {WORDS[c].label}
            </Text>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {SCORES.map((n) => (
                <ScoreButton key={n} n={n} label={`${WORDS[c].label} for everyone, ${n} of 5`} chosen={draft.everyone[c] === n} onPress={() => onScore(c, n)} />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 4 }}>
        <Button label="Undo" icon={Undo2} variant="secondary" onPress={onUndo} disabled={draft.undo.length === 0} accessibilityHint="Takes the last one back" />
        <Button label="Go to the cards" onPress={onClose} style={{ flex: 1 }} />
      </View>
    </ModalSheet>
  );
}
