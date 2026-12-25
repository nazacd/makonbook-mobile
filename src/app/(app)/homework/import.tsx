import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { FileText, FolderOpen, Send } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { useAiGate } from '@/components/consent/AiPermission';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { SegmentedControl } from '@/components/SegmentedControl';
import { UploadRow } from '@/components/sets/UploadRow';
import { usePdfPick } from '@/components/sets/usePdfPick';
import { canImport, importOff, megabytes, SUBJECT } from '@/components/sets/words';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { useDraft, useHomework, useUploads } from '@/lib/api/sets';
import { usePerson } from '@/lib/practice/hooks';
import type { GiveHomework, Subject } from '@/lib/sets/types';
import { drop, dropDraft, send, titleOf, type Draft } from '@/lib/sets/upload';

// A teacher's PDF on its way to being homework: what was chosen (here, or
// shared from another app), its title and subject, one button. Then it is
// sent; when it has arrived, its set's page takes over. Everything that can
// be seen before sending is checked here, so nobody waits for a "no".

export default function ImportScreen() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const draft = useDraft();
  const uploads = useUploads();
  const { q, off } = useHomework();
  const { pick, busy } = usePdfPick({ stay: true });
  const [sent, setSent] = useState<string | null>(null);
  const mine = uploads.find((u) => u.key === sent);
  const arrived = mine?.phase === 'done' ? mine.set?.id : undefined;

  useEffect(() => {
    if (!arrived || !sent) return;
    haptics.success();
    router.replace({ pathname: '/homework/set/[id]', params: { id: arrived } });
    drop(sent);
  }, [arrived, sent]);

  if (off) return <Redirect href="/assign" />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 16, paddingBottom: insets.bottom + 20, gap: 14 }}>
      {draft ? (
        q.data ? (
          <Chosen key={draft.key} draft={draft} home={q.data} group={Number(group) || undefined} onSent={setSent} onOther={() => void pick()} busy={busy} />
        ) : q.isError ? (
          <>
            <Notice tone="error" title={`${titleOf(draft.name)} is here`} message={`But your groups couldn’t be loaded. ${describeError(q.error)}`} />
            <Button label="Try again" onPress={() => void q.refetch()} loading={q.isFetching} />
          </>
        ) : (
          <Skeleton height={180} radius={16} />
        )
      ) : mine ? (
        <>
          <UploadRow u={mine} />
          {mine.phase === 'sending' && (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              You can leave this page: it goes on being sent. If the app is closed before it is all there, it goes on when you open it again.
            </Text>
          )}
          <View style={{ flex: 1 }} />
          {mine.phase === 'failed' && <Button label="Choose another PDF" onPress={() => void pick()} loading={busy} />}
          <Button label="Back to homework" variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/assign'))} />
        </>
      ) : (
        <>
          {uploads.map((u) => (
            <UploadRow key={u.key} u={u} />
          ))}
          <Text variant="body" style={{ color: colors.ink2 }}>
            Choose a PDF with exercises. We read the questions and their answers, and you check them before anyone gets them.
          </Text>
          <Button label="Choose a PDF" icon={FolderOpen} onPress={() => void pick()} loading={busy} />
        </>
      )}
    </ScrollView>
  );
}

/** The group's own subject, or the only one they teach, or the last set's; null: they say. */
function subjectOf(home: GiveHomework, group: number | undefined): Subject | null {
  const one = home.groups.find((g) => g.id === group)?.subject;
  if (one) return one;
  const all = new Set(home.groups.map((g) => g.subject));
  if (all.size === 1) return [...all][0] ?? null;
  return home.sets[0]?.subject ?? null;
}

function Chosen({ draft, home, group, onSent, onOther, busy }: { draft: Draft; home: GiveHomework; group?: number; onSent: (key: string) => void; onOther: () => void; busy: boolean }) {
  const colors = useColors();
  const person = usePerson();
  const { before, sheet } = useAiGate();
  const i = home.import;
  const [title, setTitle] = useState(() => titleOf(draft.name));
  const [subject, setSubject] = useState<Subject | null>(() => subjectOf(home, group));
  const open = canImport(i);
  const wrong = !open ? importOff(i) : !draft.pdf ? 'This file isn’t a PDF. Choose another one.' : draft.size > i.max_bytes ? `This PDF is ${megabytes(draft.size)}. The most is ${megabytes(i.max_bytes)}: send only the pages you need.` : null;
  const go = () => {
    onSent(draft.key);
    send(person, draft, subject!, title.trim() || titleOf(draft.name) || 'Homework');
  };
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
          <Icon as={FileText} size={22} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
            {draft.name}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {megabytes(draft.size)}
          </Text>
        </View>
      </View>
      {wrong ? (
        <Notice tone={open ? 'error' : 'info'} message={wrong} />
      ) : (
        <>
          <View style={{ paddingTop: fieldTopRoom }}>
            <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} placeholder={titleOf(draft.name)} returnKeyType="done" on="bg" />
          </View>
          <View style={{ gap: 8 }}>
            <SegmentedControl
              accessibilityLabel="Subject"
              value={subject ?? ('' as Subject)}
              onChange={setSubject}
              options={[
                { value: 'math', label: SUBJECT.math },
                { value: 'english', label: SUBJECT.english },
              ]}
            />
            {!subject && (
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                Choose the subject.
              </Text>
            )}
          </View>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {`Up to ${i.max_pages} pages, ${megabytes(i.max_bytes)}. An AI reads the questions, so don’t send pages with students’ names on them. It usually takes 3 to 10 minutes, and we’ll tell you when it is ready to check.${i.on && i.left_today <= 2 ? ` You can send ${i.left_today === 1 ? '1 more PDF' : `${i.left_today} more PDFs`} today.` : ''}`}
          </Text>
        </>
      )}
      <View style={{ flex: 1 }} />
      <View style={{ gap: 8 }}>
        {!wrong && <Button label="Send it to be read" icon={Send} onPress={() => before(go, true)} disabled={!subject} />}
        {open && <Button label="Choose another PDF" variant={wrong ? 'primary' : 'secondary'} onPress={onOther} loading={busy} />}
        {!open && (
          <Button
            label="Back to homework"
            variant="secondary"
            onPress={() => {
              dropDraft();
              if (router.canGoBack()) router.back();
              else router.replace('/assign');
            }}
          />
        )}
      </View>
      {sheet}
    </>
  );
}
