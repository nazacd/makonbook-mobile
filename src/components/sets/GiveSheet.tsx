import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { Check, ChevronDown, ChevronUp, Clock, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WhenPicker } from '@/components/assignments/teacher';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useDeleteAssignment } from '@/lib/api/assignments';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useGive, useHomework, useReloadHomework, useSetQuestions } from '@/lib/api/sets';
import { dueShort } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';
import { schoolDate } from '@/lib/schedule';
import type { GiveResult, HomeworkGroup } from '@/lib/sets/types';

import { deadline, questions, titleOfGroup } from './words';

/** What is given: a saved set, or a homework given before. */
export type Gift = { set: string; title: string; questions: number; subject: 'math' | 'english' | null } | { assignment: string; title: string; questions: number; subject: null };

/** The server takes this many questions in one homework. */
const MOST = 60;

/**
 * Gives a homework: the groups, the deadline (already each group's next
 * lesson), one button that says what will happen. Everything else is behind
 * "More". Afterwards it can be taken back while nobody has started.
 */
export function GiveSheet({ gift, group, onClose }: { gift: Gift; /** The group it was opened for: already chosen. */ group?: number; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const set = 'set' in gift ? gift.set : undefined;
  const { q } = useHomework({ group, set });
  const give = useGive();
  const [picked, setPicked] = useState<number[] | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const [showWhen, setShowWhen] = useState(false);
  const [more, setMore] = useState(gift.questions > MOST);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [left, setLeft] = useState<number[] | null>(null);
  // The same press sent again (a lost connection) is the same giving; anything changed is a new one.
  const [last, setLast] = useState<{ key: string; what: string } | null>(null);
  const list = useSetQuestions(set ?? '', more && !!set);

  const groups = q.data?.groups ?? [];
  const chosen = picked ?? firstChoice(groups, group, gift.subject);
  const toggle = (id: number) => {
    haptics.selection();
    setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  };
  const mine = groups.filter((g) => chosen.includes(g.id));
  const all = (list.data?.questions ?? []).filter((x) => x.state !== 'left_out');
  // More than the most: the first sixty, until they choose others.
  const out = left ?? (all.length > MOST ? all.slice(MOST).map((x) => x.number) : []);
  const some = out.length > 0 || gift.questions > MOST;
  const count = some ? all.length - out.length : gift.questions;
  const late = due != null && Date.parse(due) <= now;
  const bad = mine.length === 0 || late || (some && (!list.data || count === 0 || count > MOST));

  // All of them have one deadline, or each its own.
  const dues = [...new Set(mine.map((g) => due ?? g.give.due_at))];
  const summary = mine.length === 0 ? 'Choose a group.' : `${title.trim() || gift.title} · ${questions(count)} · ${mine.map((g) => titleOfGroup(g.name)).join(', ')} · ${dues.length === 1 ? `due ${deadline(dues[0]!)}` : 'due at each group’s next lesson'}`;

  const go = () => {
    const body = {
      ...('set' in gift ? { set_id: gift.set } : { assignment_id: gift.assignment }),
      groups: mine.map((g) => ({ id: g.id, ...(due ? { due_at: due } : {}) })),
      ...(some ? { question_ids: all.filter((x) => !out.includes(x.number)).map((x) => x.id) } : {}),
      ...(title.trim() ? { title: title.trim() } : {}),
      ...(note.trim() ? { instructions: note.trim() } : {}),
    };
    const what = JSON.stringify(body);
    const key = last?.what === what ? last.key : Crypto.randomUUID();
    setLast({ key, what });
    give.mutate({ key, ...body }, { onSuccess: (r) => (r.results.some((x) => x.status === 'given') ? haptics.success() : haptics.error()), onError: () => haptics.error() });
  };

  if (give.data) return <Given title={title.trim() || gift.title} results={give.data.results} onClose={onClose} />;

  return (
    <ModalSheet onClose={onClose} maxHeight="92%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 12 }}>
        <View style={{ gap: 2 }}>
          <Text variant="title3" accessibilityRole="header" numberOfLines={2} style={{ color: colors.title }}>
            {gift.title}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {questions(gift.questions)}. Who is it for?
          </Text>
        </View>
        {q.isPending ? (
          <Skeleton height={120} radius={16} />
        ) : q.isError && !q.data ? (
          <Notice tone="error" message={describeError(q.error)} />
        ) : (
          <View style={{ gap: 8 }}>
            {groups.map((g) => (
              <GroupChoice key={g.id} g={g} on={chosen.includes(g.id)} due={due ?? g.give.due_at} nextLesson={!due && g.give.why === 'next_lesson'} now={now} onPress={() => toggle(g.id)} />
            ))}
          </View>
        )}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
          <Fold icon={Clock} label={due ? 'The deadline is changed' : 'Change the deadline'} open={showWhen} onPress={() => setShowWhen(!showWhen)} />
          <Fold label="More" open={more} onPress={() => setMore(!more)} />
        </View>
        {showWhen && (
          <View style={{ gap: 8 }}>
            <WhenPicker value={due ?? mine[0]?.give.due_at ?? groups[0]?.give.due_at ?? new Date(now + 2 * 86_400_000).toISOString()} onChange={setDue} today={schoolDate(now)} />
            {late && (
              <Text variant="footnote" style={{ color: colors.bad }}>
                That time has passed.
              </Text>
            )}
            {due && (
              <View style={{ flexDirection: 'row' }}>
                <Button label="Back to the next lesson" variant="plain" onPress={() => setDue(null)} />
              </View>
            )}
          </View>
        )}
        {more && (
          <View style={{ gap: 12 }}>
            <View style={{ paddingTop: fieldTopRoom }}>
              <TextField label="Title for students" value={title} onChangeText={setTitle} maxLength={120} placeholder={gift.title} on="surface" />
            </View>
            <TextField label="A note for students" value={note} onChangeText={setNote} maxLength={2000} multiline on="surface" />
            {set && <Which all={all.map((x) => x.number)} out={out} loading={list.isPending} error={list.isError ? describeError(list.error) : null} onChange={setLeft} count={count} />}
          </View>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 8, borderTopWidth: 1, borderTopColor: colors.lineSoft }}>
        <Text variant="footnote" accessibilityLiveRegion="polite" style={{ color: colors.ink2 }}>
          {summary}
        </Text>
        {give.isError && <Notice tone="error" message={giveError(give.error)} />}
        <Button
          label={give.isError ? 'Try again' : mine.length === 0 ? 'Give' : mine.length === 1 ? `Give to ${titleOfGroup(mine[0]!.name)}` : `Give to ${mine.length} groups`}
          icon={Check}
          onPress={go}
          loading={give.isPending}
          disabled={bad}
        />
      </View>
    </ModalSheet>
  );
}

function giveError(e: unknown): string {
  if (e instanceof ApiError && (e.code === 'network' || e.code === 'timeout')) return `${describeError(e)} It won’t be given twice.`;
  return describeError(e);
}

/** Without a word from the teacher: the group it was opened for, the only one, or the only one (of the subject) that has no homework. */
function firstChoice(groups: HomeworkGroup[], group: number | undefined, subject: string | null): number[] {
  if (group && groups.some((g) => g.id === group)) return [group];
  if (groups.length === 1) return [groups[0]!.id];
  const waiting = groups.filter((g) => g.needs && (!subject || !g.subject || g.subject === subject));
  return waiting.length === 1 ? [waiting[0]!.id] : [];
}

function GroupChoice({ g, on, due, nextLesson, now, onPress }: { g: HomeworkGroup; on: boolean; due: string; nextLesson: boolean; now: number; onPress: () => void }) {
  const colors = useColors();
  const name = titleOfGroup(g.name);
  const had = g.had_set_at ? `Had this homework ${dueShort(g.had_set_at, now)}` : null;
  const line = `Due ${deadline(due)}${nextLesson ? ' · next lesson' : ''}`;
  return (
    <Tappable
      onPress={onPress}
      radius={14}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${name}. ${line}${had ? `. ${had}` : ''}`}
      surfaceStyle={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : colors.surface, paddingHorizontal: on ? 13 : 14, paddingVertical: 10 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline" numberOfLines={1} style={{ color: on ? colors.accent : colors.ink }}>
          {name}
        </Text>
        <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
          {line}
        </Text>
        {had && (
          <Text variant="footnote" weight="semiBold" style={{ color: colors.watch }}>
            {had}
          </Text>
        )}
      </View>
      <View style={{ width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 0 : 2, borderColor: colors.lineStrong, backgroundColor: on ? colors.primary : 'transparent' }}>
        {on && <Icon as={Check} size={15} color={colors.onPrimary} strokeWidth={3} />}
      </View>
    </Tappable>
  );
}

function Fold({ icon, label, open, onPress }: { icon?: typeof Clock; label: string; open: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={label} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {icon && <Icon as={icon} size={16} color={colors.accent} />}
      <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
        {label}
      </Text>
      <Icon as={open ? ChevronUp : ChevronDown} size={16} color={colors.accent} />
    </Pressable>
  );
}

/** Which of the set's questions go: their numbers, each on or off. */
function Which({ all, out, loading, error, onChange, count }: { all: number[]; out: number[]; loading: boolean; error: string | null; onChange: (out: number[]) => void; count: number }) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
        Questions{all.length > 0 ? ` · ${count} of ${all.length}` : ''}
      </Text>
      {error ? (
        <Notice tone="error" message={error} />
      ) : loading ? (
        <Skeleton height={44} radius={12} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {all.map((n) => (
            <Chip key={n} label={String(n)} selected={!out.includes(n)} onPress={() => onChange(out.includes(n) ? out.filter((x) => x !== n) : [...out, n])} />
          ))}
        </View>
      )}
      {count > MOST && (
        <Text variant="footnote" style={{ color: colors.bad }}>
          One homework takes {MOST} questions at most.
        </Text>
      )}
    </View>
  );
}

/** Each group's own answer, and the way back while nobody has started. */
function Given({ title, results, onClose }: { title: string; results: GiveResult[]; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const remove = useDeleteAssignment();
  const reload = useReloadHomework();
  const [back, setBack] = useState<string[]>([]);
  const [failed, setFailed] = useState<unknown>(null);
  const given = results.filter((r) => r.status === 'given' && r.assignment_id && !back.includes(r.assignment_id));
  const took = back.length > 0 && given.length === 0;
  const undo = async () => {
    setFailed(null);
    for (const r of given) {
      try {
        await remove.mutateAsync(r.assignment_id!);
        setBack((x) => [...x, r.assignment_id!]);
      } catch (e) {
        haptics.error();
        setFailed(e);
      }
    }
    reload();
  };
  return (
    <ModalSheet onClose={onClose} maxHeight="85%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 12 }}>
        <Text variant="title3" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: colors.title }}>
          {took ? 'Taken back' : given.length > 0 ? 'Homework given' : 'It wasn’t given'}
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {took ? `“${title}” is gone from the students’ apps.` : title}
        </Text>
        {results.map((r) => {
          const name = titleOfGroup(r.group_name);
          const ok = r.status === 'given';
          const gone = ok && back.includes(r.assignment_id!);
          return (
            <Tappable
              key={r.group_id}
              onPress={ok && !gone ? () => (onClose(), router.push({ pathname: '/assign/[id]', params: { id: r.assignment_id! } })) : undefined}
              disabled={!ok || gone}
              radius={14}
              accessibilityRole={ok && !gone ? 'button' : undefined}
              surfaceStyle={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10, opacity: gone ? 0.6 : 1 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
                  {name}
                </Text>
                <Text variant="footnote" style={{ color: ok ? colors.ink2 : colors.bad }}>
                  {gone ? 'Taken back' : ok ? `Given · due ${deadline(r.due_at!)}` : r.code === 'forbidden' ? 'This isn’t one of your groups.' : describeError(new ApiError(422, 'invalid_assignment', r.message ?? ''))}
                </Text>
              </View>
              {ok && !gone && <Icon as={Check} size={18} color={colors.good} strokeWidth={2.6} />}
            </Tappable>
          );
        })}
        {failed != null && <Notice tone="error" message={failed instanceof ApiError && failed.code === 'has_work' ? 'A student has started it already. You can close it on its own page.' : describeError(failed)} />}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 4, gap: 8 }}>
        <Button label="Done" onPress={onClose} />
        {given.length > 0 && <Button label="Undo: take it back" variant="secondary" icon={Undo2} onPress={() => void undo()} loading={remove.isPending} />}
      </View>
    </ModalSheet>
  );
}
