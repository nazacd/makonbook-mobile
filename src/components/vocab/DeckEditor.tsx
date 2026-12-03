import { router, Stack } from 'expo-router';
import { ChevronDown, ClipboardPaste, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AboveKeyboard } from '@/components/AboveKeyboard';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { deckSlug, useDeckDetail, useSaveDeck, type DeckInput, type UserDeck } from '@/lib/api/vocabSocial';
import { useSaveSettings, useSettings } from '@/lib/vocab/hooks';

type Row = { key: number; id?: string; word: string; part_of_speech: string; definition: string; example: string; /** The two optional fields are shown. */ more: boolean };

const MAX_WORDS = 200;
let keys = 0;
const blank = (): Row => ({ key: ++keys, word: '', part_of_speech: '', definition: '', example: '', more: false });
const fromDeck = (d: UserDeck): Row[] => d.words.map((w) => ({ key: ++keys, id: w.id, word: w.word, part_of_speech: w.part_of_speech ?? '', definition: w.definition, example: w.example, more: !!(w.part_of_speech || w.example) }));

/**
 * Lines pasted in: "word - meaning", "word: meaning" or "word<tab>meaning",
 * with an optional third part as the example.
 */
export function parsePasted(text: string): Row[] {
  const rows: Row[] = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split(/\t| [-–—] |: /).map((p) => p.trim());
    if (parts.length < 2 || !parts[0] || !parts[1]) continue;
    const example = parts.slice(2).join(' ');
    rows.push({ ...blank(), word: parts[0], definition: parts[1], example, more: example !== '' });
  }
  return rows;
}

// Making or editing a deck (the web's DeckEditor): a title, a line about it,
// and its words (word and meaning needed; part of speech and an example
// sentence help, and sit behind "More" so a row stays short on a phone). Many
// words can be pasted at once. A new deck is turned on for studying.
export function DeckEditorScreen({ id }: { id?: string }) {
  return id ? <Existing id={id} /> : <Editor />;
}

function Existing({ id }: { id: string }) {
  const colors = useColors();
  const detail = useDeckDetail(id);
  if (detail.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 14 }}>
        <Skeleton height={56} radius={12} />
        <Skeleton height={56} radius={12} />
        <Skeleton height={220} radius={16} />
      </View>
    );
  }
  if (detail.isError || !detail.data?.deck.mine) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        <Notice tone="error" title="You can’t edit this deck" message={detail.error ? describeError(detail.error) : 'Only its owner can.'} />
      </View>
    );
  }
  return <Editor deck={detail.data.deck} />;
}

function Editor({ deck }: { deck?: UserDeck }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const save = useSaveDeck();
  const settings = useSettings();
  const saveSettings = useSaveSettings();
  const [title, setTitle] = useState(deck?.title ?? '');
  const [description, setDescription] = useState(deck?.description ?? '');
  const [rows, setRows] = useState<Row[]>(() => (deck ? fromDeck(deck) : [blank(), blank(), blank()]));
  const [pasting, setPasting] = useState(false);
  const [tried, setTried] = useState(false);

  const filled = rows.filter((r) => r.word.trim() || r.definition.trim());
  const missing = filled.filter((r) => !r.word.trim() || !r.definition.trim());
  const seen = new Map<string, number>();
  for (const r of filled) seen.set(r.word.trim().toLowerCase(), (seen.get(r.word.trim().toLowerCase()) ?? 0) + 1);
  const twice = [...seen].filter(([w, n]) => w && n > 1).map(([w]) => w);
  const problem = !title.trim() ? 'Give the deck a title.' : filled.length === 0 ? 'Add at least one word.' : missing.length > 0 ? 'Each word needs its meaning (and each meaning its word).' : twice.length > 0 ? `“${twice[0]}” is in the deck twice.` : filled.length > MAX_WORDS ? `At most ${MAX_WORDS} words in a deck.` : null;

  const set = (key: number, field: 'word' | 'part_of_speech' | 'definition' | 'example', value: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  const submit = () => {
    setTried(true);
    if (problem) {
      haptics.error();
      return;
    }
    const input: DeckInput = {
      title: title.trim(),
      description: description.trim(),
      words: filled.map((r) => ({ id: r.id, word: r.word.trim(), part_of_speech: r.part_of_speech.trim() || null, definition: r.definition.trim(), example: r.example.trim() })),
    };
    save.mutate(
      { id: deck?.id, input },
      {
        onSuccess: (newId) => {
          haptics.success();
          if (deck) {
            router.back();
            return;
          }
          // A new deck is studied straight away, and its own page takes the editor's place.
          if (settings.data) saveSettings.mutate({ ...settings.data, active: [...settings.data.active, deckSlug(newId)] });
          router.replace({ pathname: '/vocab/decks/[id]', params: { id: newId } });
        },
        onError: () => haptics.error(),
      },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: deck ? 'Edit deck' : 'New deck' }} />
      <AboveKeyboard>
        <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 12 }}>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            Words you met in a passage, a book or a test. Private until you share it.
          </Text>
          <TextField label="Title" value={title} onChangeText={setTitle} maxLength={80} placeholder="Words from The Great Gatsby" error={tried && !title.trim() ? 'Give the deck a title.' : null} />
          <TextField label="About it (optional)" value={description} onChangeText={setDescription} maxLength={300} placeholder="Where the words come from, who it’s for" />

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
            <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
              Words{' '}
              <Text variant="title3" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                {filled.length}
              </Text>
            </Text>
            <Button label="Paste a list" icon={ClipboardPaste} variant="plain" onPress={() => setPasting(true)} />
          </View>

          {rows.map((r, i) => {
            const bad = tried && (r.word.trim() || r.definition.trim()) && (!r.word.trim() || !r.definition.trim());
            return (
              <View key={r.key} style={{ gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text variant="micro" style={{ color: bad ? colors.bad : colors.ink3 }}>
                    Word {i + 1}
                  </Text>
                  <Pressable
                    onPress={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [blank()]))}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove word ${i + 1}`}
                    style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.badTint : 'transparent' })}>
                    <Icon as={Trash2} size={17} color={colors.ink3} />
                  </Pressable>
                </View>
                <TextField label="Word" value={r.word} onChangeText={(t) => set(r.key, 'word', t)} maxLength={100} autoCapitalize="none" error={bad && !r.word.trim() ? 'The word is missing.' : null} />
                <TextField label="Meaning" value={r.definition} onChangeText={(t) => set(r.key, 'definition', t)} maxLength={1000} multiline error={bad && !r.definition.trim() ? 'The meaning is missing.' : null} />
                {r.more ? (
                  <>
                    <TextField label="Part of speech (verb, noun…)" value={r.part_of_speech} onChangeText={(t) => set(r.key, 'part_of_speech', t)} maxLength={30} autoCapitalize="none" />
                    <TextField label="An example sentence" hint="Fill the gap uses it." value={r.example} onChangeText={(t) => set(r.key, 'example', t)} maxLength={1000} multiline />
                  </>
                ) : (
                  <Pressable
                    onPress={() => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, more: true } : x)))}
                    accessibilityRole="button"
                    accessibilityLabel={`Add a part of speech and an example to word ${i + 1}`}
                    style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, opacity: pressed ? 0.6 : 1 })}>
                    <Icon as={ChevronDown} size={15} color={colors.accent} />
                    <Text variant="footnote" weight="semiBold" style={{ color: colors.accent }}>
                      Part of speech and an example
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          <Pressable
            onPress={() => setRows((rs) => [...rs, blank()])}
            disabled={rows.length >= MAX_WORDS}
            accessibilityRole="button"
            accessibilityLabel="Add a word"
            style={({ pressed }) => ({ height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent', opacity: rows.length >= MAX_WORDS ? 0.4 : 1 })}>
            <Icon as={Plus} size={16} color={colors.ink2} />
            <Text variant="subhead" weight="semiBold" style={{ color: colors.ink2 }}>
              Add a word
            </Text>
          </Pressable>
        </ScrollView>

        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 10, gap: 8 }}>
          {tried && problem && (
            <Text variant="subhead" style={{ color: colors.bad }}>
              {problem}
            </Text>
          )}
          {save.error && (
            <Text variant="subhead" style={{ color: colors.bad }}>
              {save.error instanceof ApiError && save.error.code === 'too_many_decks' ? 'You have 30 decks already: delete one to make another.' : describeError(save.error)}
            </Text>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text variant="footnote" style={{ color: colors.ink3, flex: 1, fontVariant: ['tabular-nums'] }}>
              {filled.length} of {MAX_WORDS} words
            </Text>
            <Button label={deck ? 'Save' : 'Make the deck'} onPress={submit} loading={save.isPending} />
          </View>
        </View>
      </AboveKeyboard>
      {pasting && (
        <PasteSheet
          onClose={() => setPasting(false)}
          onAdd={(added) => {
            setRows((rs) => [...rs.filter((r) => r.word.trim() || r.definition.trim()), ...added]);
            setPasting(false);
          }}
        />
      )}
    </View>
  );
}

function PasteSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (rows: Row[]) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const rows = parsePasted(text);
  return (
    <ModalSheet onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 20, gap: 14 }}>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
          Paste a list
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          One word a line: the word, then its meaning, separated by a dash, a colon or a tab. An example can follow.
        </Text>
        <TextField label="Words to paste" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} placeholder={'ubiquitous - found everywhere\nlaconic: using few words'} on="surface" />
        <Button label={rows.length ? `Add ${rows.length} ${rows.length === 1 ? 'word' : 'words'}` : 'Add'} onPress={() => onAdd(rows)} disabled={rows.length === 0} />
      </ScrollView>
    </ModalSheet>
  );
}
