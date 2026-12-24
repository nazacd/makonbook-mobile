import { router, Stack, useLocalSearchParams } from 'expo-router';
import { BookOpenCheck, HeartHandshake } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { normalCase, parseClassName } from '@/lib/groups';
import { useChildNotifications } from '@/lib/parent/hooks';
import { dateTimeIn, describeParentError } from '@/lib/parent/i18n';
import { useParent } from '@/lib/parent/session';

// Where a "homework not done" notification leads a parent (the API's spec
// 43.4): the lessons their child came to without it, and how to help. The
// parent endpoints have no homework of their own, so the list is made from
// the notifications themselves, whose words say the group and the day
// ("<group>, 24-dekabr"); the group's working name is shown as a class.

/** "MS LOLA FOUND MATH 15:00 TTS, 24-dekabr" as a class and a day; any other words stay as they are. */
function lessonOf(body: string): { title: string; teacher: string | null; day: string | null } {
  const at = body.lastIndexOf(', ');
  if (at < 0) return { title: body, teacher: null, day: null };
  const name = parseClassName(body.slice(0, at));
  return { title: name.title, teacher: name.teacher, day: body.slice(at + 2) };
}

export default function ChildHomeworkScreen() {
  const colors = useColors();
  const { child } = useLocalSearchParams<{ child: string }>();
  const { t, lang, kids } = useParent();
  const kid = kids.find((k) => String(k.client_id) === child);
  const list = useChildNotifications(kid);
  const [pulling, setPulling] = useState(false);
  const items = (list.data?.items ?? []).filter((n) => n.kind === 'homework');
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            void list.refetch().finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Stack.Screen options={{ title: t.homework }} />
      {list.isPending ? (
        [0, 1].map((i) => <Skeleton key={i} height={84} radius={16} />)
      ) : list.isError && !list.data ? (
        <ErrorState title={t.loadFailed} message={describeParentError(t, list.error)} onRetry={() => void list.refetch()} retrying={list.isFetching} retryLabel={t.tryAgain} />
      ) : items.length === 0 ? (
        <EmptyState icon={BookOpenCheck} title={t.homeworkNone} message={t.homeworkNoneBody} />
      ) : (
        <>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {t.homeworkIntro(kid ? normalCase(kid.first_name) : '')}
          </Text>
          {items.map((n) => {
            const l = lessonOf(n.body);
            return (
              <View key={n.id} accessible accessibilityLabel={`${[l.title, l.teacher, l.day].filter(Boolean).join(', ')}. ${t.homeworkNotDone}`} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="title3" style={{ color: colors.ink }}>
                      {l.day ?? l.title}
                    </Text>
                    {l.day && (
                      <Text variant="subhead" style={{ color: colors.ink2 }}>
                        {[l.title, l.teacher].filter(Boolean).join(' · ')}
                      </Text>
                    )}
                  </View>
                  <Chip label={t.homeworkNotDone} tone="watch" />
                </View>
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  {dateTimeIn(lang, n.created_at)}
                </Text>
              </View>
            );
          })}
          <View style={{ borderRadius: 16, backgroundColor: colors.accentTint, padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon as={HeartHandshake} size={20} color={colors.accent} />
              <Text variant="headline" accessibilityRole="header" style={{ flex: 1, color: colors.ink }}>
                {t.homeworkHelpTitle}
              </Text>
            </View>
            <Text variant="subhead" style={{ color: colors.ink }}>
              {t.homeworkHelp}
            </Text>
            <Button label={t.homeworkAsk} variant="secondary" onPress={() => router.push({ pathname: '/parent/report', params: { child: child ?? '' } })} style={{ alignSelf: 'flex-start' }} />
          </View>
        </>
      )}
    </ScrollView>
  );
}
