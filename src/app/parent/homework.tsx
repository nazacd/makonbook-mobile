import { router, Stack, useLocalSearchParams } from 'expo-router';
import { BookOpenCheck, Eye } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { plainText } from '@/lib/api/foundation';
import { isNotThere } from '@/lib/api/homework';
import { parseClassName } from '@/lib/groups';
import { useChildHomework, useChildNotifications, type ParentNotification } from '@/lib/parent/hooks';
import { dateIn, dateTimeIn, describeParentError, type Lang, type Strings } from '@/lib/parent/i18n';
import { useParent } from '@/lib/parent/session';
import type { ChildHomeworkCheck } from '@/lib/parent/types';

// Where a "homework not done" notification leads a parent (the API's spec
// 43): their child's homework checks of the last two months, each done or
// not, and a polite word to keep an eye on it. An API without the checks
// answers 404: then the notifications themselves are shown, as they came.
export default function ChildHomeworkScreen() {
  const colors = useColors();
  const { child } = useLocalSearchParams<{ child: string }>();
  const { t, lang, kids } = useParent();
  const kid = kids.find((k) => String(k.client_id) === child);
  const checks = useChildHomework(kid);
  const old = checks.isError && !checks.data && isNotThere(checks.error);
  const notices = useChildNotifications(old ? kid : undefined);
  const [pulling, setPulling] = useState(false);
  const q = old ? notices : checks;
  const told = (notices.data?.items ?? []).filter((n) => n.kind === 'homework');
  const list = checks.data?.checks ?? [];
  const none = old ? told.length === 0 : list.length === 0;
  const watch = old ? told.length > 0 : list.some((c) => !c.done);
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
            void q.refetch().finally(() => setPulling(false));
          }}
          tintColor={colors.ink2}
          colors={[colors.accent]}
          progressBackgroundColor={colors.surface}
        />
      }>
      <Stack.Screen options={{ title: t.homework }} />
      {q.isPending ? (
        [0, 1].map((i) => <Skeleton key={i} height={84} radius={16} />)
      ) : q.isError && !q.data ? (
        <ErrorState title={t.loadFailed} message={describeParentError(t, q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} retryLabel={t.tryAgain} />
      ) : none ? (
        <EmptyState icon={BookOpenCheck} title={t.homeworkNone} message={t.homeworkNoneBody} />
      ) : (
        <>
          {watch && <Watch t={t} child={child ?? ''} />}
          {!old && (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {t.homeworkIntro}
            </Text>
          )}
          {old ? told.map((n) => <NoticeCard key={n.id} n={n} lang={lang} />) : list.map((c) => <CheckCard key={c.id} c={c} t={t} lang={lang} />)}
        </>
      )}
    </ScrollView>
  );
}

function Box({ label, children }: { label: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={label} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 4 }}>
      {children}
    </View>
  );
}

function CheckCard({ c, t, lang }: { c: ChildHomeworkCheck; t: Strings; lang: Lang }) {
  const colors = useColors();
  const name = parseClassName(c.group.name);
  const subject = c.subject === 'math' ? t.subjectMath : c.subject === 'english' ? t.subjectEnglish : null;
  const what = [subject ?? name.title, name.teacher].filter(Boolean).join(' · ');
  const lessons = c.lessons.map((l) => t.courseLesson(l.number, plainText(l.title)));
  const state = c.done ? t.homeworkDone : t.homeworkNotDone;
  return (
    <Box label={[dateIn(lang, c.day), what, ...lessons, state].join('. ')}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text variant="title3" style={{ color: colors.ink }}>
            {dateIn(lang, c.day)}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {what}
          </Text>
        </View>
        <Chip label={state} tone={c.done ? 'good' : 'watch'} />
      </View>
      {lessons.map((l) => (
        <Text key={l} variant="footnote" style={{ color: colors.ink3 }}>
          {l}
        </Text>
      ))}
    </Box>
  );
}

/** A notification as it came, from an API that has no list of checks. */
function NoticeCard({ n, lang }: { n: ParentNotification; lang: Lang }) {
  const colors = useColors();
  const at = dateTimeIn(lang, n.created_at);
  return (
    <Box label={`${n.title}. ${n.body}. ${at}`}>
      <Text variant="headline" style={{ color: colors.ink }}>
        {n.title}
      </Text>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {n.body}
      </Text>
      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        {at}
      </Text>
    </Box>
  );
}

/** "Please keep an eye on it", in the words of the school's messages. */
function Watch({ t, child }: { t: Strings; child: string }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 16, backgroundColor: colors.accentTint, padding: 16, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon as={Eye} size={20} color={colors.accent} />
        <Text variant="headline" accessibilityRole="header" style={{ flex: 1, color: colors.ink }}>
          {t.homeworkWatchTitle}
        </Text>
      </View>
      <Text variant="subhead" style={{ color: colors.ink }}>
        {t.homeworkWatch}
      </Text>
      <Button label={t.homeworkAsk} variant="secondary" onPress={() => router.push({ pathname: '/parent/report', params: { child } })} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}
