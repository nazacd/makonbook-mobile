import { router } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import type { Assignment } from '@/lib/api/assignments';
import { dueShort } from '@/lib/assignments/format';
import { testName } from '@/lib/practice/run';
import type { HomeworkGroup } from '@/lib/sets/types';

import { lessonLine, titleOfGroup } from './words';

/** The homework a group has now: open or waiting to open, the one due first; else none. */
export function openHomework(list: Assignment[], group: number): Assignment | undefined {
  return list.filter((a) => a.group_id === group && a.kind === 'homework' && (a.status === 'open' || a.status === 'scheduled')).sort((a, b) => a.due_at.localeCompare(b.due_at))[0];
}

/** Every group of the teacher: what homework it has, until when, how many have done it; or "No homework yet" and the way to give one. */
export function HomeworkGroups({ groups, list, now }: { groups: HomeworkGroup[]; list: Assignment[]; now: number }) {
  return (
    <View style={{ gap: 10 }}>
      {groups.map((g) => (
        <GroupCard key={g.id} g={g} a={openHomework(list, g.id)} more={list.filter((a) => a.group_id === g.id && a.kind === 'homework' && a.status === 'open').length - 1} now={now} />
      ))}
    </View>
  );
}

function GroupCard({ g, a, more, now }: { g: HomeworkGroup; a: Assignment | undefined; more: number; now: number }) {
  const colors = useColors();
  const name = titleOfGroup(g.name);
  const give = () => router.push({ pathname: '/homework/give', params: { group: String(g.id) } });
  const s = a?.summary;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
            {name}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {a && !g.needs ? `${more > 0 ? `${more + 1} open homeworks` : 'Homework is open'}` : a ? 'Nothing new since the last lesson' : lessonLine(g)}
          </Text>
        </View>
        <Button label="Give" icon={Plus} variant="tonal" onPress={give} accessibilityHint={`Homework for ${name}`} />
      </View>
      {a && s && (
        <Tappable
          onPress={() => router.push({ pathname: '/assign/[id]', params: { id: a.id } })}
          radius={12}
          accessibilityRole="button"
          accessibilityLabel={`${testName(a.title)}, due ${dueShort(a.due_at, now)}. ${s.done} of ${s.students} done`}
          surfaceStyle={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 8 }}>
          <View style={{ flex: 1, gap: 5 }}>
            <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
              {testName(a.title)}
            </Text>
            <ProgressBar value={s.students ? s.done / s.students : 0} height={5} />
            <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
              {a.status === 'scheduled' ? `Opens ${dueShort(a.opens_at, now)}` : `Due ${dueShort(a.due_at, now)}`} · {s.done} of {s.students} done
            </Text>
          </View>
          <Icon as={ChevronRight} size={16} color={colors.ink3} />
        </Tappable>
      )}
    </View>
  );
}
