import * as Crypto from 'expo-crypto';
import { CircleHelp, Hand, X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { PARK_REASONS, useParked, useSaveParked, type ParkedQuestion, type ParkReason } from '@/lib/api/learning';
import type { Answered } from '@/lib/practice/mistakes';
import { SUBJECT_LABEL, testName } from '@/lib/practice/run';

// "Ask later" on a question: park it in a folder, say what happened, add a
// note, to bring to class. It then waits under Problem questions. Once parked
// the pill reads "Asked"; pressing it again edits the same parked question.

export const UNSORTED = 'Unsorted';
export const sameFolder = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The student's folders: Unsorted first, then the others, most recently used first, no repeats. */
export function foldersOf(items: ParkedQuestion[]): string[] {
  const out: string[] = [];
  for (const n of [UNSORTED, ...items.map((p) => p.folder)]) if (n.trim() && !out.some((o) => sameFolder(o, n))) out.push(n.trim());
  return out;
}

/** "Day 3 · Math · Module 1 · Q12". */
export const questionPlace = (q: { title: string; subject: Answered['subject']; module: number; position: number }) => `${testName(q.title)} · ${SUBJECT_LABEL[q.subject]} · Module ${q.module} · Q${q.position}`;

export function AskLater({ item }: { item: Answered }) {
  const colors = useColors();
  const parked = useParked();
  const mine = parked.data?.find((p) => p.question_id === item.id);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={mine ? 'Asked: change what you parked' : 'Ask later'}
        style={({ pressed }) => ({ height: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: mine ? colors.accent : colors.lineStrong, backgroundColor: mine ? colors.accentTint : pressed ? colors.surface2 : 'transparent' })}>
        <Icon as={mine ? Hand : CircleHelp} size={15} color={mine ? colors.accent : colors.ink2} strokeWidth={2} />
        <Text variant="footnote" weight="semiBold" style={{ color: mine ? colors.accent : colors.ink2 }}>
          {mine ? 'Asked' : 'Ask later'}
        </Text>
      </Pressable>
      {open && <AskLaterSheet item={item} folders={foldersOf(parked.data ?? [])} current={mine} onClose={() => setOpen(false)} />}
    </>
  );
}

function AskLaterSheet({ item, folders, current, onClose }: { item: Answered; folders: string[]; current?: ParkedQuestion; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const save = useSaveParked();
  const [folder, setFolder] = useState(current?.folder ?? UNSORTED);
  const [newFolder, setNewFolder] = useState('');
  const [reason, setReason] = useState<ParkReason | null>(current?.reason ?? null);
  const [note, setNote] = useState(current?.note ?? '');
  const chips = folders.some((f) => sameFolder(f, folder)) ? folders : [...folders, folder];
  const target = (newFolder.trim() || folder).slice(0, 40) || UNSORTED;

  const park = () =>
    save.mutate(
      {
        id: current?.id ?? Crypto.randomUUID(),
        test: item.code,
        version: item.version,
        subject: item.subject,
        module: item.module as 1 | 2,
        position: item.position,
        question_id: item.id,
        folder: target,
        reason,
        note: note.trim(),
        fix: current?.fix ?? '',
        status: current?.status ?? 'waiting',
      },
      {
        onSuccess: () => {
          haptics.success();
          onClose();
        },
        onError: () => haptics.error(),
      },
    );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ maxHeight: '86%', backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10, paddingBottom: insets.bottom + 16 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
                Ask later
              </Text>
              <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink3 }}>
                {questionPlace(item)}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon as={X} size={22} color={colors.ink2} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, gap: 14 }} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 8 }}>
              <Text variant="micro" style={{ color: colors.ink3 }}>
                What happened?
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {PARK_REASONS.map((r) => (
                  <Chip key={r.value} label={r.label} selected={reason === r.value} onPress={() => setReason(reason === r.value ? null : r.value)} />
                ))}
              </View>
            </View>
            <View style={{ gap: 8 }}>
              <Text variant="micro" style={{ color: colors.ink3 }}>
                Folder
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {chips.map((f) => (
                  <Chip
                    key={f}
                    label={f}
                    selected={!newFolder.trim() && sameFolder(f, folder)}
                    onPress={() => {
                      setFolder(f);
                      setNewFolder('');
                    }}
                  />
                ))}
              </View>
              <TextField label="Or a new folder" value={newFolder} onChangeText={setNewFolder} maxLength={40} on="surface" />
            </View>
            <TextField label="A note for yourself (optional)" value={note} onChangeText={setNote} maxLength={300} multiline on="surface" />
            {save.isError && <Notice tone="error" message={describeError(save.error)} />}
            <Button label={current ? 'Save' : 'Park it'} onPress={park} loading={save.isPending} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
