import { Archive, ChevronRight, CircleAlert, Clock, FileText, MoreHorizontal } from 'lucide-react-native';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import type { PdfSet } from '@/lib/sets/types';

import { questions, setLine } from './words';

/**
 * A saved set in a list: one press does the next thing with it (give it; look
 * at the questions that need it; see how the reading goes), the dots open the
 * set itself.
 */
export function SetRow({ set, now, onGive }: { set: PdfSet; now: number; onGive: (set: PdfSet) => void }) {
  const colors = useColors();
  const open = () => router.push({ pathname: '/homework/set/[id]', params: { id: set.id } });
  const press = () => (set.state === 'ready' && !set.archived ? onGive(set) : set.state === 'check' ? router.push({ pathname: '/homework/check/[id]', params: { id: set.id } }) : open());
  const next = set.state === 'ready' && !set.archived ? 'Gives it to a group' : set.state === 'check' ? 'Checks them' : 'Opens the set';
  const more = set.state === 'ready' || set.state === 'check';
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}>
      <Tappable
        onPress={press}
        radius={16}
        style={{ flex: 1 }}
        surfaceStyle={{ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 12, paddingRight: 4, paddingVertical: 10 }}
        accessibilityRole="button"
        accessibilityLabel={`${set.title}. ${setLine(set, now)}${set.state === 'check' ? `. ${questions(set.to_check)} to check` : ''}`}
        accessibilityHint={next}>
        <View style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: set.subject === 'math' ? colors.mathTint : colors.englishTint }}>
          <Icon as={set.archived ? Archive : set.state === 'failed' ? CircleAlert : set.progress?.waiting ? Clock : FileText} size={20} color={set.subject === 'math' ? colors.math : colors.english} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
            {set.title}
          </Text>
          <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {setLine(set, now)}
          </Text>
          {set.state === 'reading' && !set.progress?.waiting && <ProgressBar value={(set.progress?.percent ?? 0) / 100} height={5} />}
          {set.state === 'check' && (
            <View style={{ flexDirection: 'row' }}>
              <Chip tone="info" label={`${questions(set.to_check)} to check`} />
            </View>
          )}
        </View>
        {!more && <Icon as={ChevronRight} size={18} color={colors.ink3} />}
      </Tappable>
      {more && (
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`More about ${set.title}`} style={({ pressed }) => ({ width: 48, minHeight: 68, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
          <Icon as={MoreHorizontal} size={20} color={colors.ink2} />
        </Pressable>
      )}
    </View>
  );
}
