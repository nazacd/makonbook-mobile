import { Redirect, router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { TeacherPractice } from '@/components/practice/TeacherPractice';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useTabBottomPadding } from '@/components/shell/AppTabs';
import { EmptyState } from '@/components/States';
import { groupTitle } from '@/components/TeacherGroupRow';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { TeacherWords } from '@/components/vocab/TeacherWords';
import { useColors } from '@/design/colors';
import { useTeacherAssignments } from '@/lib/api/assignments';
import { supportOnly, useMe } from '@/lib/api/queries';
import { dayLetters, parseClassName } from '@/lib/groups';

// Groups (teachers; the web's "/groups"): each group opens its hub (students,
// assignments, roadmap progress, and on to its mock tests and vocabulary).
// The two overviews across every group, mock tests and words, are a tap away.
export default function GroupsTab() {
  // Not for a support teacher without groups: a link to it lands on Today.
  return supportOnly(useMe().data) ? <Redirect href="/" /> : <Groups />;
}

function Groups() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const groups = useMe().data?.groups ?? [];
  const assignments = useTeacherAssignments();
  const [view, setView] = useState<'groups' | 'practice' | 'words'>('groups');
  const padBottom = useTabBottomPadding(96);
  const open = (id: number) => (assignments.data ?? []).filter((a) => a.group_id === id && (a.status === 'open' || a.status === 'overdue')).length;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8 }}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
        <SegmentedControl
          accessibilityLabel="What to show for your groups"
          value={view}
          onChange={setView}
          options={[
            { value: 'groups', label: 'Groups' },
            { value: 'practice', label: 'Mock tests' },
            { value: 'words', label: 'Words' },
          ]}
        />
      </View>
      {view === 'practice' ? (
        <TeacherPractice embedded />
      ) : view === 'words' ? (
        <TeacherWords embedded />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: padBottom, gap: 10 }}>
          {groups.length === 0 ? (
            <EmptyState picture="emptyClasses" title="No groups yet" message="Your groups appear here once you teach one in HolliHop." />
          ) : (
            groups.map((g) => {
              const name = parseClassName(g.name, g.discipline);
              const slot = g.schedule[0];
              const n = open(g.id);
              const math = name.subject === 'Math';
              return (
                <Tappable
                  key={g.id}
                  onPress={() => router.push({ pathname: '/group/[id]', params: { id: String(g.id) } })}
                  radius={16}
                  surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${groupTitle(g)}${n ? `, ${n} open ${n === 1 ? 'assignment' : 'assignments'}` : ''}`}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: math ? colors.mathTint : name.subject === 'English' ? colors.englishTint : colors.surface2 }}>
                    <Text variant="callout" weight="bold" style={{ color: math ? colors.math : name.subject === 'English' ? colors.english : colors.ink2 }}>
                      {math ? 'M' : name.subject === 'English' ? 'RW' : '·'}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
                      {groupTitle(g)}
                    </Text>
                    <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
                      {[g.office, slot && `${slot.begin_time} · ${dayLetters(slot.weekdays)}`].filter(Boolean).join(' · ')}
                    </Text>
                    {n > 0 && (
                      <Text variant="caption" style={{ color: colors.accent }}>
                        {n} open {n === 1 ? 'assignment' : 'assignments'}
                      </Text>
                    )}
                  </View>
                  <Icon as={ChevronRight} size={18} color={colors.ink3} />
                </Tappable>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}
