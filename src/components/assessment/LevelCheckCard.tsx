import { Image } from 'expo-image';
import { ArrowRight, Calculator, CircleCheck, Clock, ListOrdered, PencilLine, RotateCcw, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { art } from '@/design/assets';
import { useColors, type Hue } from '@/design/colors';
import type { PlacementSubject } from '@/lib/types';

export type LevelCheckSubject = { subject: PlacementSubject; label: string; line: string; hue: Hue; picture: keyof typeof art; calculator: boolean };

export const LEVEL_CHECK_SUBJECTS: LevelCheckSubject[] = [
  { subject: 'math', label: 'Math', line: 'Algebra, functions, geometry and data', hue: 'math', picture: 'levelcheckMath', calculator: true },
  { subject: 'english', label: 'English', line: 'Grammar, vocabulary and reading', hue: 'english', picture: 'levelcheckEnglish', calculator: false },
];

/** How a subject's test stands, where that is known (the first run's offer). */
export type LevelCheckStanding = { kind: 'progress'; answered: number; total: number; minutesLeft: number } | { kind: 'done'; level: string; score: number };

// A subject's Level Check as a card in its colour: its picture, what it
// covers and its size. On the Level Check's own screen and, with how the test
// stands (begun, or done with its level and score), in the first run's offer.
export function LevelCheckCard({ subject: { label, line, hue, picture, calculator }, standing, onPress }: { subject: LevelCheckSubject; standing?: LevelCheckStanding; onPress: () => void }) {
  const colors = useColors();
  const says =
    standing?.kind === 'progress'
      ? `In progress: ${standing.answered} of ${standing.total} answered, ${standing.minutesLeft} minutes left`
      : standing?.kind === 'done'
        ? `Done: ${standing.level}, about ${standing.score} out of 800. Take it again`
        : `50 questions, 60 minutes${calculator ? ', with a calculator' : ''}`;
  return (
    <Card tint={hue} onPress={onPress} accessibilityLabel={`${label} Level Check. ${says}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="micro" style={{ color: colors[hue] }}>
              Level Check
            </Text>
            {standing?.kind === 'progress' && <Chip label="In progress" tone="watch" />}
            {standing?.kind === 'done' && <Chip label="Done" tone="good" icon={CircleCheck} />}
          </View>
          <Text variant="largeTitle" style={{ color: colors.ink }}>
            {label}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2, marginTop: 2 }}>
            {standing?.kind === 'done' ? `${standing.level} · about ${standing.score} of 800` : line}
          </Text>
        </View>
        <Image source={art[picture]} style={{ width: 96, height: 96 }} contentFit="contain" aria-hidden />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
          {standing?.kind === 'progress' ? (
            <>
              <Bit icon={PencilLine} text={`${standing.answered} of ${standing.total} answered`} />
              <Bit icon={Clock} text={`${standing.minutesLeft} min left`} />
            </>
          ) : standing?.kind === 'done' ? (
            <Bit icon={RotateCcw} text="Take it again" />
          ) : (
            <>
              <Bit icon={ListOrdered} text="50 questions" />
              <Bit icon={Clock} text="60 min" />
              {calculator && <Bit icon={Calculator} text="Calculator" />}
            </>
          )}
        </View>
        <Icon as={ArrowRight} size={18} color={colors.ink2} />
      </View>
    </Card>
  );
}

function Bit({ icon, text }: { icon: LucideIcon; text: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon as={icon} size={15} color={colors.ink2} />
      <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  );
}
