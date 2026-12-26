import { NotebookPen, Undo2, Users } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { useLessonAnswer } from '@/lib/api/sets';
import { formatDate } from '@/lib/schedule';
import type { HomeworkGroup } from '@/lib/sets/types';

import { lessonLine, titleOfGroup } from './words';

/** The chosen group's last lesson: what was given, or the two answers that need no homework here, one press each. */
export function LessonAnswer({ g }: { g: HomeworkGroup }) {
  const colors = useColors();
  const save = useLessonAnswer();
  const lesson = g.lesson;
  const said = lesson?.homework === 'paper' || lesson?.homework === 'skipped';
  const answer = (a: 'paper' | 'skipped' | null) => lesson && save.mutate({ group: g.id, day: lesson.day, answer: a }, { onSuccess: () => haptics.success(), onError: () => haptics.error() });
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon as={said ? NotebookPen : Users} size={20} color={colors.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {titleOfGroup(g.name)}
          </Text>
          <Text variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.ink2 }}>
            {lesson ? `Lesson on ${formatDate(lesson.day)} · ${lesson.homework === 'given' ? 'homework given' : lessonLine(g).replace(/^./, (c) => c.toLowerCase())}` : 'No lesson yet'}
          </Text>
        </View>
        {said && <Button label="Undo" variant="plain" icon={Undo2} onPress={() => answer(null)} loading={save.isPending} />}
      </View>
      {g.needs && !said && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Answer label="Given on paper" onPress={() => answer('paper')} disabled={save.isPending} />
          <Answer label="No homework this time" onPress={() => answer('skipped')} disabled={save.isPending} />
        </View>
      )}
      {save.isError && <Notice tone="error" message={describeError(save.error)} />}
    </View>
  );
}

/** As wide as its words need: on a narrow phone the two are one under the other. */
function Answer({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  const colors = useColors();
  return (
    <Tappable onPress={onPress} disabled={disabled} radius={22} accessibilityRole="button" accessibilityLabel={label} style={{ flexGrow: 1 }} surfaceStyle={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 14, paddingVertical: 8, opacity: disabled ? 0.5 : 1 }}>
      <Text variant="subhead" weight="bold" style={{ color: colors.accent, textAlign: 'center' }}>
        {label}
      </Text>
    </Tappable>
  );
}
