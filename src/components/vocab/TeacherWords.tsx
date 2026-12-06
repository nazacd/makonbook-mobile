import { router } from 'expo-router';
import { Library, ShieldAlert, Users, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConnectionLine } from '@/components/ConnectionLine';
import { useTabBottomPadding } from '@/components/shell/AppTabs';
import { Icon } from '@/components/Icon';
import { EmptyState } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { groupTitle, TeacherGroupRow } from '@/components/TeacherGroupRow';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useMe } from '@/lib/api/queries';
import { useDecksToCheck } from '@/lib/api/vocabSocial';
import type { Profile } from '@/lib/api/types';
import { useVocabSummary } from '@/lib/vocab/summary';

// The teacher's Words: the students' decks and the ones waiting for a look,
// then each group with how many of its students studied words this week, each
// opening the group's progress.
export function TeacherWords({ embedded = false }: { /** Under another screen's own header: no room left for the status bar. */ embedded?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const profile = useMe().data as Profile; // the signed-in layout only renders with a profile
  const summary = useVocabSummary(profile.groups.map((g) => g.id));
  const [pulling, setPulling] = useState(false);
  const toCheck = useDecksToCheck();
  // Hidden decks stay in the list; the ones waiting are the reported ones still up.
  const waiting = toCheck.data?.filter((d) => !d.hidden).length ?? 0;
  const tabBottom = useTabBottomPadding(48);

  return (
    <ScrollView
      className="flex-1 bg-brand"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: (embedded ? 0 : insets.top) + 16, paddingBottom: embedded ? tabBottom : 32, paddingHorizontal: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            Promise.all([summary.refetch(), toCheck.refetch()]).finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.ink]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <ConnectionLine style={{ marginBottom: 12 }} />
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        <DecksTile icon={Library} title="Students’ decks" line="What students made and shared" onPress={() => router.push('/vocab/decks')} />
        <DecksTile icon={ShieldAlert} title="To check" count={waiting} line={waiting ? 'Reported decks wait for a look' : 'No reported decks'} alert={waiting > 0} onPress={() => router.push({ pathname: '/vocab/decks', params: { tab: 'moderation' } })} />
      </View>
      {profile.groups.length === 0 ? (
        <EmptyState icon={Users} title="No groups yet" message="Your groups appear here once you teach one in HolliHop." />
      ) : (
        profile.groups.map((g, i) => {
          const s = summary.groups[g.id];
          return (
            <TeacherGroupRow
              key={g.id}
              group={g}
              first={i === 0}
              onPress={() => router.push({ pathname: '/vocab/group/[id]', params: { id: String(g.id), name: groupTitle(g) } })}
              details={s && s.studied > 0 && `${s.studied} of ${s.students} studied this week`}
              right={
                s &&
                s.studied > 0 && (
                  <View className="items-end">
                    <Text variant="subhead" weight="semiBold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                      {s.studied}/{s.students}
                    </Text>
                    <Text variant="footnote" style={{ color: colors.ink3 }}>
                      this week
                    </Text>
                  </View>
                )
              }
            />
          );
        })
      )}
    </ScrollView>
  );
}

/** A way into the students' decks: all that were shared, or the ones reported. */
function DecksTile({ icon, title, count, line, alert = false, onPress }: { icon: LucideIcon; title: string; count?: number; line: string; alert?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tappable onPress={onPress} radius={16} style={{ flex: 1 }} surfaceStyle={{ minHeight: 112, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 10 }} accessibilityRole="button" accessibilityLabel={`${title}${count ? `, ${count}` : ''}. ${line}`}>
      <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: alert ? colors.badTint : colors.accentTint }}>
        <Icon as={icon} size={19} color={alert ? colors.bad : colors.accent} />
      </View>
      <View>
        <Text variant="headline" style={{ color: colors.ink }}>
          {title}
          {count ? (
            <Text variant="headline" style={{ color: colors.bad, fontVariant: ['tabular-nums'] }}>
              {'  '}
              {count}
            </Text>
          ) : null}
        </Text>
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {line}
        </Text>
      </View>
    </Tappable>
  );
}
