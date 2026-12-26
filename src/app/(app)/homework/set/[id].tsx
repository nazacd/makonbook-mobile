import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Archive, ArchiveRestore, Clock, FileText, FileUp, ListChecks, Pencil, RotateCcw, School, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { Section } from '@/components/Section';
import { GiveSheet } from '@/components/sets/GiveSheet';
import { usePdfPick } from '@/components/sets/usePdfPick';
import { questions, SUBJECT, titleOfGroup } from '@/components/sets/words';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { isNotHere, setFile, useChangeSet, useDeleteSet, useRetrySet, useSet } from '@/lib/api/sets';
import { dueShort } from '@/lib/assignments/format';
import { openPage } from '@/lib/browser';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import type { PdfSet } from '@/lib/sets/types';

// One set of a teacher's own questions: while it is read, how far it is; when
// it couldn't be read, why and what to do; then the next step (check, give),
// and what else can be done with it. A notification opens it with `start`:
// if questions wait, their check opens at once.

export default function SetScreen() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  const colors = useColors();
  const q = useSet(id);
  const s = q.data;
  const toCheck = start === '1' && s?.state === 'check';
  const went = useRef(false);
  useEffect(() => {
    if (!toCheck || went.current) return;
    went.current = true;
    router.setParams({ start: undefined });
    router.push({ pathname: '/homework/check/[id]', params: { id } });
  }, [toCheck, id]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 16 }}>
      {s ? (
        <Body key={s.id} s={s} />
      ) : q.isError ? (
        isNotHere(q.error) ? (
          <Notice tone="info" title="This set isn’t here any more" message="It was deleted, or it belongs to another teacher." />
        ) : (
          <ErrorState title="Couldn’t open the set" message={describeError(q.error)} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        )
      ) : (
        <>
          <Skeleton height={64} radius={16} />
          <Skeleton height={52} radius={14} />
          <Skeleton height={180} radius={16} />
        </>
      )}
    </ScrollView>
  );
}

function Body({ s }: { s: PdfSet }) {
  const colors = useColors();
  const now = useNow();
  const change = useChangeSet();
  const remove = useDeleteSet();
  const retry = useRetrySet();
  const { pick, busy } = usePdfPick();
  const [giving, setGiving] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const file = useMutation({ mutationFn: async () => openPage((await setFile(s.id)).url), onError: () => haptics.error() });
  /** It can't be read now, and goes on by itself: nothing to press. */
  const waiting = s.state === 'reading' ? (s.progress?.waiting ?? null) : null;
  const readable = s.state === 'check' || s.state === 'ready';
  const facts = [SUBJECT[s.subject], readable && questions(s.questions), s.left_out > 0 && `${s.left_out} left out`, s.file?.pages && `${s.file.pages} ${s.file.pages === 1 ? 'page' : 'pages'}`].filter(Boolean).join(' · ');
  const del = () =>
    confirm({ title: `Delete “${s.title}”?`, message: 'The PDF and its questions go for good.', confirm: 'Delete', destructive: true, onConfirm: () => remove.mutate(s.id, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/assign')), onError: () => haptics.error() }) });
  const error = change.error ?? remove.error ?? retry.error ?? file.error;
  return (
    <>
      <View style={{ gap: 4 }}>
        <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
          {s.title}
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {facts}
          {s.archived ? ' · archived' : ''}
        </Text>
      </View>

      {waiting && <Waiting for={waiting} text={s.progress!.text} percent={s.progress!.percent} />}
      {s.state === 'reading' && !waiting && (
        <View accessibilityLiveRegion="polite" style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 10 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {s.progress?.text ?? 'Reading your PDF'}
          </Text>
          <ProgressBar value={(s.progress?.percent ?? 0) / 100} height={8} accessibilityLabel={`${Math.round(s.progress?.percent ?? 0)}% read`} />
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            It usually takes 3 to 10 minutes. You can close the app: we’ll send a notification when it is ready to check.
          </Text>
        </View>
      )}
      {s.state === 'failed' && (
        <>
          <Notice tone="warning" title={s.problem?.message ?? 'We couldn’t read this PDF.'} message={s.problem?.what_to_do ?? 'Try another file.'} />
          {s.problem?.can_retry && <Button label="Try again" icon={RotateCcw} onPress={() => retry.mutate(s.id)} loading={retry.isPending} />}
          {/* The same file would only fail again: a better one is a new import. */}
          {s.problem && !s.problem.can_retry && <Button label="Choose another PDF" icon={FileUp} variant="secondary" onPress={() => void pick()} loading={busy} />}
        </>
      )}
      {readable && s.note && <Notice tone="info" message={s.note} />}
      {s.state === 'check' && (
        <>
          <Notice tone="info" title={`${questions(s.to_check)} to check`} message="We weren’t sure about them. Look at them, then the set can be given." />
          <Button label={`Check ${questions(s.to_check)}`} icon={ListChecks} onPress={() => router.push({ pathname: '/homework/check/[id]', params: { id: s.id } })} />
        </>
      )}
      {s.state === 'ready' && !s.archived && <Button label="Give this homework" onPress={() => setGiving(true)} disabled={s.questions === 0} />}
      {error && <Notice tone="error" message={describeError(error)} />}

      <Section>
        {readable && <ListRow icon={ListChecks} label="See all questions" subtitle="Read, correct or leave out" onPress={() => router.push({ pathname: '/homework/check/[id]', params: { id: s.id, all: '1' } })} />}
        {s.file && <ListRow icon={FileText} label="Open the PDF" separator={readable} onPress={() => file.mutate()} value={file.isPending ? '…' : undefined} />}
        <ListRow icon={Pencil} label="Rename" separator onPress={() => setRenaming(true)} />
        {readable && <ListRow icon={s.archived ? ArchiveRestore : Archive} label={s.archived ? 'Take out of the archive' : 'Archive'} separator onPress={() => change.mutate({ id: s.id, archived: !s.archived }, { onSuccess: () => haptics.success() })} />}
        {s.given.times === 0 && (s.state !== 'reading' || waiting) && <ListRow icon={Trash2} label="Delete" destructive separator onPress={del} />}
      </Section>

      {s.given.groups.length > 0 && (
        <Section title="Given to">
          {s.given.groups.map((g, i) => (
            <ListRow key={g.id} label={titleOfGroup(g.name)} value={`${g.times > 1 ? `${g.times} times, last ` : ''}${dueShort(g.last_at, now)}`} separator={i > 0} />
          ))}
        </Section>
      )}
      {giving && <GiveSheet gift={{ set: s.id, title: s.title, questions: s.questions, subject: s.subject }} onClose={() => setGiving(false)} />}
      {renaming && <Rename s={s} onClose={() => setRenaming(false)} />}
    </>
  );
}

/** A reading that is held up: calm, in the server's words, with nothing to press. */
function Waiting({ for: why, text, percent }: { for: 'busy' | 'school'; text: string; percent: number }) {
  const colors = useColors();
  const school = why === 'school';
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 14, borderRadius: 16, backgroundColor: colors.infoTint, padding: 16 }}>
      <Icon as={school ? School : Clock} size={24} color={colors.info} />
      <View style={{ flex: 1, gap: 8 }}>
        <Text variant="body" weight="semiBold" style={{ color: colors.ink }}>
          {text}
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          You can close the app. A notification comes when it is ready to check.
        </Text>
        {!school && percent > 0 && <ProgressBar value={percent / 100} height={6} accessibilityLabel={`${Math.round(percent)}% read`} />}
      </View>
    </View>
  );
}

function Rename({ s, onClose }: { s: PdfSet; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const change = useChangeSet();
  const [title, setTitle] = useState(s.title);
  const save = () => (title.trim() === s.title ? onClose() : change.mutate({ id: s.id, title: title.trim() }, { onSuccess: onClose, onError: () => haptics.error() }));
  return (
    <ModalSheet onClose={onClose} paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <View style={{ paddingHorizontal: 16, paddingTop: 10 + fieldTopRoom, gap: 14 }}>
        <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} autoFocus returnKeyType="done" onSubmitEditing={() => title.trim() && save()} on="surface" />
        {change.isError && <Notice tone="error" message={describeError(change.error)} />}
        <Button label="Save" onPress={save} loading={change.isPending} disabled={!title.trim()} />
      </View>
    </ModalSheet>
  );
}
