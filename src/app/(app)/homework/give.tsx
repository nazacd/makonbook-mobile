import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { BookOpenText, ChevronRight, FileUp, History, Library, ListChecks, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { GiveSheet, type Gift } from '@/components/sets/GiveSheet';
import { LessonAnswer } from '@/components/sets/LessonAnswer';
import { SetRow } from '@/components/sets/SetRow';
import { UploadRow } from '@/components/sets/UploadRow';
import { usePdfPick } from '@/components/sets/usePdfPick';
import { canImport, importOff, questions, titleOfGroup } from '@/components/sets/words';
import { ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useHomework, useUploads } from '@/lib/api/sets';
import { dueShort } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';

// "Give homework", from the Assign tab, a group and the evening reminder: what
// can be given now, quickest first. The homework the group had last time, the
// teacher's saved sets, a new PDF, then the ways there were before (a course's
// lesson, the question bank). With a group chosen, its last lesson is on top
// with the two answers that need nothing here.

const giftOf = (s: { id: string; title: string; questions: number; subject: 'math' | 'english' }): Gift => ({ set: s.id, title: s.title, questions: s.questions, subject: s.subject });

export default function GiveHomeworkScreen() {
  const params = useLocalSearchParams<{ group?: string }>();
  const colors = useColors();
  const now = useNow();
  const asked = Number(params.group) || undefined;
  // Asked with the reminder's group, so it comes first; another chip needs no new request.
  const { q, off } = useHomework({ group: asked });
  const uploads = useUploads();
  const { pick, busy } = usePdfPick();
  const [chosen, setChosen] = useState<number | null | undefined>(undefined);
  const [gift, setGift] = useState<Gift | null>(null);
  const [pulling, setPulling] = useState(false);

  if (off) return <Redirect href="/assign" />;
  const groups = q.data?.groups ?? [];
  const id = chosen === undefined ? (asked ?? (groups.length === 1 ? groups[0]!.id : null)) : chosen;
  const group = groups.find((g) => g.id === id);
  const sets = q.data?.sets ?? [];
  const last = group?.last_given;
  // The same set twice, once as "last time" and once in the list, would be one too many.
  const again = last && last.questions > 0 ? last : null;
  const listed = sets.filter((s) => !again || s.id !== again.set_id);
  const i = q.data?.import;
  const way = (source: 'curriculum' | 'custom') => router.push({ pathname: '/assign/new', params: { kind: 'homework', source, ...(group ? { group: String(group.id) } : {}) } });

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={async () => {
              setPulling(true);
              await q.refetch();
              setPulling(false);
            }}
            tintColor={colors.ink2}
            colors={[colors.accent]}
            progressBackgroundColor={colors.surface}
          />
        }>
        {q.isPending ? (
          <>
            <Skeleton height={44} radius={22} />
            <Skeleton height={68} radius={16} />
            <Skeleton height={68} radius={16} />
            <Skeleton height={68} radius={16} />
          </>
        ) : !q.data ? (
          <ErrorState title="Couldn’t load your homework" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : (
          <>
            {groups.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
                {groups.map((g) => (
                  <Chip key={g.id} label={titleOfGroup(g.name)} selected={g.id === id} onPress={() => setChosen(g.id === id ? null : g.id)} />
                ))}
              </ScrollView>
            )}
            {group && <LessonAnswer key={group.id} g={group} />}
            {uploads.map((u) => (
              <UploadRow key={u.key} u={u} />
            ))}
            {again && (
              <Part title="Again">
                <Way
                  icon={History}
                  label={again.title}
                  text={`${questions(again.questions)} · given last time, ${dueShort(again.given_at, now)}`}
                  onPress={() => setGift(again.set_id ? { set: again.set_id, title: again.title, questions: again.questions, subject: null } : { assignment: again.assignment_id, title: again.title, questions: again.questions, subject: null })}
                />
              </Part>
            )}
            {listed.length > 0 && (
              <Part title="Your saved sets">
                {listed.map((s) => (
                  <SetRow key={s.id} set={s} now={now} onGive={(x) => setGift(giftOf(x))} />
                ))}
                <Way icon={Library} label="All saved sets" onPress={() => router.push({ pathname: '/homework/sets', params: group ? { group: String(group.id) } : {} })} />
              </Part>
            )}
            <Part title={listed.length > 0 ? 'New' : 'Your own exercises'}>
              <Way
                icon={FileUp}
                label="Import a PDF"
                text={i ? (canImport(i) ? 'We read the questions, you check them, and they stay in your saved sets.' : importOff(i)) : undefined}
                onPress={i && canImport(i) ? () => void pick(group?.id) : undefined}
                busy={busy}
              />
              {listed.length === 0 && <Way icon={Library} label="All saved sets" onPress={() => router.push('/homework/sets')} />}
            </Part>
            <Part title="From SATMAKON">
              <Way icon={BookOpenText} label="A lesson’s homework" onPress={() => way('curriculum')} />
              <Way icon={ListChecks} label="The question bank" text="Choose the skills, we choose the questions." onPress={() => way('custom')} />
            </Part>
          </>
        )}
      </ScrollView>
      {gift && <GiveSheet gift={gift} group={group?.id} onClose={() => setGift(null)} />}
    </>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink2 }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Way({ icon, label, text, onPress, busy = false }: { icon: LucideIcon; label: string; text?: string; /** Without it: only a line that says why. */ onPress?: () => void; busy?: boolean }) {
  const colors = useColors();
  return (
    <Tappable
      onPress={onPress}
      disabled={!onPress || busy}
      radius={16}
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      accessibilityLabel={text ? `${label}. ${text}` : label}
      surfaceStyle={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 10 }}>
      <View style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: onPress ? colors.accentTint : colors.surface2 }}>
        <Icon as={icon} size={20} color={onPress ? colors.accent : colors.ink3} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline" numberOfLines={1} style={{ color: onPress ? colors.ink : colors.ink2 }}>
          {label}
        </Text>
        {!!text && (
          <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {text}
          </Text>
        )}
      </View>
      {busy ? <ActivityIndicator color={colors.accent} /> : onPress && <Icon as={ChevronRight} size={18} color={colors.ink3} />}
    </Tappable>
  );
}
