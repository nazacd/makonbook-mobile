import { Check, FileSearch, ImageIcon, Info, Pencil, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/assessment/Choice';
import { useRichImages } from '@/components/assignments/teacher';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { RichContent } from '@/components/practice/RichContent';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import type { ImageLinks } from '@/lib/api/assignments';
import type { CheckAnswer, QuestionSaved, SetQuestion } from '@/lib/sets/types';

import { Counts } from './Counts';
import { CropSheet } from './CropSheet';
import { EditSheet } from './EditSheet';
import { ListOrder } from './ListOrder';
import { Printed } from './Printed';
import { answerOf, isMissing, isUnread, printedNumber, whyWords } from './words';

/**
 * One question of a set, as students will see it, with the answer we have
 * already chosen: "right as it is" is one press, another answer two (choose
 * it, then the same button), leaving it out one. The printed question is one
 * press away, changing the text behind another. Give it a `key` per question.
 */
export function QuestionCheck({ set, q, images, busy, error, onAnswer, onSaved }: { set: string; q: SetQuestion; images: ImageLinks; busy: CheckAnswer['do'] | null; error: string | null; onAnswer: (a: CheckAnswer) => void; onSaved: (r: QuestionSaved) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const img = useRichImages(images);
  const have = answerOf(q);
  const mcq = q.type === 'mcq' && !!q.choices;
  // For a typed answer: the ones that were found, each a choice.
  const found = [...new Set([...(have ? [have] : []), ...q.suggestions.map((s) => s.answer)])];
  const [pick, setPick] = useState<string | null>(have);
  const [typing, setTyping] = useState(!mcq && found.length === 0);
  const [typed, setTyped] = useState('');
  const [sheet, setSheet] = useState<'printed' | 'edit' | 'crop' | null>(null);
  const answer = typing ? typed.trim() || null : pick;
  const unread = isUnread(q);
  const out = q.state === 'left_out';
  const same = answer != null && answer === have;
  const from = (a: string) => {
    const s = q.suggestions.find((x) => x.answer === a);
    if (!s || q.suggestions.length < 2) return null;
    return s.from.includes('key') ? 'in the PDF’s answers' : q.suggestions.filter((x) => x.from.includes('solution')).length > 1 ? 'one of our solutions' : 'our solution';
  };
  const saved = (r: QuestionSaved) => {
    setSheet(null);
    onSaved(r);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text variant="title3" accessibilityRole="header" style={{ color: colors.title }}>
              Question {q.number}
            </Text>
            {printedNumber(q) && (
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                Number {printedNumber(q)} in the PDF
              </Text>
            )}
          </View>
          <Tool icon={Pencil} label="Edit" onPress={() => setSheet('edit')} />
          <Tool icon={FileSearch} label="In the PDF" onPress={() => setSheet('printed')} />
        </View>
        {out && <Notice tone="info" message="Left out: students don’t get this question." />}
        {q.state === 'to_check' &&
          q.why.map((w, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, borderRadius: 12, backgroundColor: colors.infoTint, paddingHorizontal: 12, paddingVertical: 10 }}>
              <View style={{ marginTop: 1 }}>
                <Icon as={Info} size={16} color={colors.info} />
              </View>
              <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
                {whyWords(w)}
              </Text>
            </View>
          ))}

        {!!q.passage && (
          <View style={{ borderRadius: 12, backgroundColor: colors.paper2, padding: 14 }}>
            <RichContent text={q.passage} images={img.images} links={img.links} />
          </View>
        )}
        {!!q.stem.trim() && <RichContent text={q.stem} images={img.images} links={img.links} fontSize={17} />}
        {(q.figures.length > 0 || q.why.some((w) => w.code === 'picture')) && (
          <View style={{ flexDirection: 'row' }}>
            <Tool icon={ImageIcon} label={q.figures.length > 0 ? 'Wrong picture? Cut it out again' : 'Add the picture from the PDF'} onPress={() => setSheet('crop')} />
          </View>
        )}

        {isMissing(q) ? null : mcq ? (
          <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="The right answer">
            {Object.keys(q.choices!)
              .sort()
              .map((l) => (
                <View key={l} style={{ gap: 4 }}>
                  <Choice letter={l} content={<RichContent text={q.choices![l]!} images={img.images} links={img.links} displayMath />} selected={pick === l} onSelect={() => setPick(l)} />
                  {from(l) && (
                    <Text variant="caption" style={{ color: colors.ink2, paddingLeft: 14 }}>
                      {l}: {from(l)}
                    </Text>
                  )}
                </View>
              ))}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Text variant="micro" style={{ color: colors.ink2 }}>
              {found.length > 1 ? 'Which answer is right?' : 'The answer students type'}
            </Text>
            {found.map((a) => (
              <View key={a} style={{ gap: 4 }}>
                <Typed value={a} on={!typing && pick === a} onPress={() => (setTyping(false), setPick(a))} />
                {from(a) && (
                  <Text variant="caption" style={{ color: colors.ink2, paddingLeft: 14 }}>
                    {from(a)!.replace(/^./, (c) => c.toUpperCase())}
                  </Text>
                )}
              </View>
            ))}
            {!typing && pick === have && <Counts counts={q.counts} />}
            {typing ? (
              <View style={{ paddingTop: fieldTopRoom }}>
                <TextField label="The right answer" value={typed} onChangeText={setTyped} maxLength={100} autoCapitalize="none" autoCorrect={false} autoFocus={found.length > 0} returnKeyType="done" hint={HINT[q.answer_kind]} on="bg" />
              </View>
            ) : (
              <View style={{ flexDirection: 'row' }}>
                <Chip label="Another answer" onPress={() => setTyping(true)} />
              </View>
            )}
            {!typing && pick === have && <ListOrder set={set} q={q} onSaved={onSaved} disabled={busy != null} />}
          </View>
        )}
        {!!q.explanation && <Explanation text={q.explanation} img={img} />}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
        {error && <Notice tone="error" message={error} />}
        {out ? (
          <Button label="Put it back" icon={Undo2} onPress={() => onAnswer({ do: 'undo' })} loading={busy === 'undo'} />
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Leave out" variant="secondary" onPress={() => onAnswer({ do: 'leave_out' })} loading={busy === 'leave_out'} disabled={busy != null} />
            <View style={{ flex: 1 }}>
              {unread ? (
                <Button label={isMissing(q) ? 'Copy it in' : 'Complete the text'} icon={Pencil} onPress={() => setSheet('edit')} disabled={busy != null} />
              ) : (
                <Button
                  label={!answer ? 'Choose the answer' : answer.length > 12 ? (same ? 'Right' : 'Use this') : same ? `Right: ${answer}` : `It’s ${answer}`}
                  icon={answer ? Check : undefined}
                  onPress={() => onAnswer(same ? { do: 'ok' } : { do: 'answer', answer: answer! })}
                  loading={busy === 'ok' || busy === 'answer'}
                  disabled={busy != null || !answer}
                  accessibilityHint="Saves it and shows the next question"
                />
              )}
            </View>
          </View>
        )}
      </View>
      {sheet === 'printed' && <Printed set={set} q={q} onClose={() => setSheet(null)} />}
      {sheet === 'edit' && <EditSheet set={set} q={q} images={images} onSaved={saved} onClose={() => setSheet(null)} />}
      {sheet === 'crop' && <CropSheet set={set} q={q} figure={q.figures[0]?.key ?? null} onSaved={saved} onClose={() => setSheet(null)} />}
    </View>
  );
}

const HINT: Partial<Record<SetQuestion['answer_kind'], string>> = {
  expression: 'Like x^2 - 9 or (x+3)(x-3).',
  list: 'Separate them with ; like 2; -3.',
  equation: 'Like y = 2x + 3.',
  text: 'A word or two. Capitals don’t matter.',
  number: 'Like 12, 3.5 or 7/2.',
};

function Tool({ icon, label, onPress }: { icon: typeof Pencil; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 12, backgroundColor: pressed ? colors.line : colors.surface2 })}>
      <Icon as={icon} size={16} color={colors.accent} />
      <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** An answer that is typed, as something to choose. */
function Typed({ value, on, onPress }: { value: string; on: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={value}
      style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? colors.engine : colors.lineStrong, backgroundColor: colors.paper, paddingHorizontal: on ? 13 : 14, paddingVertical: 10 }}>
      <Text variant="headline" style={{ flex: 1, color: colors.ink }}>
        {value}
      </Text>
      {on && <Icon as={Check} size={18} color={colors.engine} strokeWidth={2.6} />}
    </Pressable>
  );
}

function Explanation({ text, img }: { text: string; img: ReturnType<typeof useRichImages> }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
        <Text variant="subhead" weight="bold" style={{ color: colors.accent }}>
          {open ? 'Hide the solution' : 'Show the solution'}
        </Text>
      </Pressable>
      {open && (
        <View style={{ borderLeftWidth: 3, borderLeftColor: colors.info, borderRadius: 8, backgroundColor: colors.surface2, padding: 12 }}>
          <RichContent text={text} images={img.images} links={img.links} fontSize={15} color={colors.ink2} />
        </View>
      )}
    </View>
  );
}
