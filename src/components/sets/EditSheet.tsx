import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRichImages } from '@/components/assignments/teacher';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { RichContent } from '@/components/practice/RichContent';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import * as haptics from '@/design/haptics';
import type { ImageLinks } from '@/lib/api/assignments';
import { saveQuestion } from '@/lib/api/sets';
import { confirm } from '@/lib/confirm';
import type { QuestionEdit, QuestionSaved, SetQuestion } from '@/lib/sets/types';

import { markedError } from './words';

/**
 * Changing a question's text, choices, answers or explanation. Only what was
 * changed is sent. A formula is written as the server gives it, between \( and
 * \): the line under a field shows how students will see it.
 */
export function EditSheet({ set, q, images, onSaved, onClose }: { set: string; q: SetQuestion; images: ImageLinks; onSaved: (r: QuestionSaved) => void; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const letters = Object.keys(q.choices ?? {}).sort();
  const [passage, setPassage] = useState(q.passage ?? '');
  const [stem, setStem] = useState(q.stem);
  const [choices, setChoices] = useState<Record<string, string>>(q.choices ?? {});
  const [correct, setCorrect] = useState(q.correct);
  const [accepted, setAccepted] = useState((q.accepted ?? []).join('\n'));
  const [explanation, setExplanation] = useState(q.explanation ?? '');
  const forms = accepted
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 10)
    .map((x) => x.slice(0, 100));

  const edit: QuestionEdit = {
    ...(passage !== (q.passage ?? '') ? { passage: passage.trim() } : {}),
    ...(stem !== q.stem ? { stem: stem.trim() } : {}),
    ...(letters.some((l) => choices[l] !== q.choices![l]) ? { choices } : {}),
    ...(correct !== q.correct ? { correct: correct ?? undefined } : {}),
    ...(q.type === 'grid_in' && forms.join('\n') !== (q.accepted ?? []).join('\n') ? { accepted: forms } : {}),
    ...(explanation !== (q.explanation ?? '') ? { explanation: explanation.trim() } : {}),
  };
  const changed = Object.keys(edit).length > 0;
  const save = useMutation({
    mutationFn: () => saveQuestion(set, q.id, edit),
    onSuccess: (r) => {
      haptics.success();
      onSaved(r);
    },
    onError: () => haptics.error(),
  });
  const close = () => (changed && !save.isPending ? confirm({ title: 'Leave without saving?', message: 'Your changes to this question will be lost.', cancel: 'Keep editing', confirm: 'Leave', destructive: true, onConfirm: onClose }) : onClose());

  return (
    <ModalSheet onClose={close} height="92%" paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16, gap: 16 }}>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.title }}>
          Edit question {q.number}
        </Text>
        <Box label="Question" value={stem} onChange={setStem} images={images} />
        {(q.passage != null || passage !== '') && <Box label="Text to read" value={passage} onChange={setPassage} images={images} />}
        {letters.map((l) => (
          <Box key={l} label={`Choice ${l}`} value={choices[l] ?? ''} onChange={(v) => setChoices({ ...choices, [l]: v })} images={images} small />
        ))}
        {letters.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              The right answer
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {letters.map((l) => (
                <Chip key={l} label={l} selected={correct === l} onPress={() => setCorrect(l)} />
              ))}
            </View>
          </View>
        ) : (
          <Box label="Right answers, one on a line" hint="Every way a student may type it, like 3/4 and 0.75." value={accepted} onChange={setAccepted} />
        )}
        <Box label="Explanation" value={explanation} onChange={setExplanation} images={images} />
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 8, borderTopWidth: 1, borderTopColor: colors.lineSoft }}>
        {save.isError && <Notice tone="error" message={markedError(save.error)} />}
        <Button label="Save" onPress={() => save.mutate()} loading={save.isPending} disabled={!changed || stem.trim() === ''} />
        <Button label="Cancel" variant="plain" onPress={close} />
      </View>
    </ModalSheet>
  );
}

function Box({ label, hint, value, onChange, images, small = false }: { label: string; hint?: string; value: string; onChange: (v: string) => void; /** With them: shows how students see it. */ images?: ImageLinks; small?: boolean }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const img = useRichImages(images);
  // Worth showing only when what is typed isn't what is seen.
  const rich = images != null && /\\[([]|\*|<u>|!\[/.test(value);
  return (
    <View style={{ gap: 6 }}>
      <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        scrollEnabled={false}
        accessibilityLabel={label}
        accessibilityHint={hint}
        selectionColor={colors.accent}
        style={{ minHeight: small ? 48 : 76, borderRadius: 12, borderWidth: focused ? 2 : 1.5, borderColor: focused ? colors.accent : colors.lineStrong, paddingHorizontal: focused ? 11.5 : 12, paddingVertical: focused ? 9.5 : 10, fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, color: colors.ink, textAlignVertical: 'top' }}
      />
      {hint && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          {hint}
        </Text>
      )}
      {rich && (
        <View style={{ borderLeftWidth: 3, borderLeftColor: colors.line, paddingLeft: 10 }}>
          <RichContent text={value} images={img.images} links={img.links} fontSize={15} />
        </View>
      )}
    </View>
  );
}
