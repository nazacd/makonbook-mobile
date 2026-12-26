import { router, useLocalSearchParams } from 'expo-router';
import { EyeOff, Flag, Globe2, Lock, Pencil, Plus, ShieldCheck, Trash2, Users } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { useAiGate } from '@/components/consent/AiPermission';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { ReasonSheet, useOnHue } from '@/components/vocab/decks';
import { SpeakButton } from '@/components/vocab/Game';
import { useColors, withAlpha } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { useDeckAction, useDeckDetail } from '@/lib/api/vocabSocial';
import { confirm } from '@/lib/confirm';
import { deckHue } from '@/lib/vocab/board';

// One deck: its words, and what the viewer can do with it. The owner edits,
// shares or stops sharing, deletes; another student adds it or reports it;
// a teacher keeps a reported deck up or hides it with a reason.
export default function DeckScreen() {
  const colors = useColors();
  const onHue = useOnHue();
  const { id } = useLocalSearchParams<{ id: string }>();
  const teacher = useMe().data?.kind === 'teacher';
  const query = useDeckDetail(id);
  const action = useDeckAction();
  const gate = useAiGate();
  const [sheet, setSheet] = useState<'report' | 'hide' | null>(null);
  const deck = query.data?.deck;

  if (query.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 14 }}>
        <Skeleton height={170} radius={24} />
        <Skeleton height={50} radius={14} />
        <Skeleton height={200} radius={20} />
      </View>
    );
  }
  if (query.isError || !deck) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        {missing ? <EmptyState icon={Lock} title="This deck isn’t available" message="Its owner may have stopped sharing it, or it was taken down." /> : <ErrorState title="Couldn’t load the deck" message={describeError(query.error)} onRetry={() => query.refetch()} retrying={query.isFetching} />}
      </View>
    );
  }

  const run = (a: Parameters<typeof action.mutate>[0]['action']) => action.mutate({ id: deck.id, action: a }, { onSuccess: () => haptics.selection() });
  const failed = action.error;
  const soft = withAlpha(onHue, 0.78);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 14 }}>
      {/* The deck's cover, in its own colour: who made it, its name, what it holds. */}
      <View style={{ borderRadius: 24, backgroundColor: colors[deckHue(deck.id)], padding: 20, overflow: 'hidden' }}>
        <Text aria-hidden maxFontSizeMultiplier={1} style={{ position: 'absolute', right: -6, top: -34, fontFamily: fonts.extraBold, fontSize: 170, lineHeight: 190, color: withAlpha(onHue, 0.12) }}>
          {deck.title.trim()[0]?.toUpperCase()}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {deck.mine && <Icon as={deck.published ? Globe2 : Lock} size={13} color={soft} />}
          <Text variant="micro" style={{ color: soft }}>
            {deck.mine ? (deck.published ? 'Shared' : 'Private') : `by ${deck.owner}`}
            {deck.hidden ? ' · Hidden' : ''}
          </Text>
        </View>
        <Text variant="title" accessibilityRole="header" style={{ color: onHue, marginTop: 6 }}>
          {deck.title}
        </Text>
        {deck.description ? (
          <Text variant="subhead" style={{ color: soft, marginTop: 6 }}>
            {deck.description}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <Text variant="footnote" weight="bold" style={{ color: onHue, fontVariant: ['tabular-nums'] }}>
            {deck.word_count} {deck.word_count === 1 ? 'word' : 'words'}
          </Text>
          {deck.published && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon as={Users} size={13} color={soft} />
              <Text variant="footnote" style={{ color: soft, fontVariant: ['tabular-nums'] }}>
                {deck.adds} {deck.adds === 1 ? 'student added it' : 'students added it'}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        {deck.mine ? (
          <>
            <Button label="Edit words" icon={Pencil} onPress={() => router.push({ pathname: '/vocab/decks/[id]/edit', params: { id: deck.id } })} />
            {!deck.hidden && <Button label={deck.published ? 'Stop sharing' : 'Share with everyone'} icon={deck.published ? Lock : Globe2} variant="tonal" onPress={() => (deck.published ? run('unpublish') : gate.before(() => run('publish')))} loading={action.isPending} />}
            <Button
              label="Delete"
              icon={Trash2}
              variant="destructive"
              onPress={() =>
                confirm({
                  title: `Delete “${deck.title}”?`,
                  message: 'Students who added it lose it too. Your reviews of its words stay.',
                  confirm: 'Delete',
                  destructive: true,
                  onConfirm: () => action.mutate({ id: deck.id, action: 'delete' }, { onSuccess: () => router.back() }),
                })
              }
            />
          </>
        ) : teacher ? (
          <>
            <Button label={deck.hidden ? 'Put it back' : 'Keep it up'} icon={ShieldCheck} onPress={() => run('keep')} loading={action.isPending} />
            {!deck.hidden && <Button label="Hide it" icon={EyeOff} variant="secondary" onPress={() => setSheet('hide')} />}
          </>
        ) : (
          <>
            {deck.added ? <Button label="Remove from my decks" variant="secondary" onPress={() => run('remove')} loading={action.isPending} /> : <Button label="Add to my decks" icon={Plus} onPress={() => run('add')} loading={action.isPending} />}
            <Button label="Report" icon={Flag} variant="plain" onPress={() => setSheet('report')} />
          </>
        )}
      </View>

      {failed && <Notice tone="error" title="That didn’t work" message={failed instanceof ApiError && failed.code === 'deck_too_small' ? 'A deck needs at least 5 words to be shared.' : describeError(failed)} />}
      {deck.hidden && (deck.mine || teacher) && <Notice tone="warning" title={deck.mine ? 'Other students can’t see this deck' : 'Hidden from students'} message={deck.hidden_reason ?? 'It was taken down.'} />}
      {teacher && (query.data?.report_reasons?.length ?? 0) > 0 && (
        <View style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 16, gap: 6 }}>
          <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
            What students reported
          </Text>
          {query.data!.report_reasons!.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <Icon as={Flag} size={14} color={colors.bad} />
              <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
                {r}
              </Text>
            </View>
          ))}
        </View>
      )}
      {deck.added && !deck.mine && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          Its words are in your flashcards and games. Turn it on or off in Lists & pace.
        </Text>
      )}
      {deck.mine && !deck.published && deck.word_count > 0 && (
        <Text variant="footnote" style={{ color: colors.ink2 }}>
          Only you see this deck. Its words are in your flashcards and games; share it so others can add it too.
        </Text>
      )}

      <View style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}>
        {deck.words.length === 0 ? (
          <Text variant="body" style={{ color: colors.ink2, textAlign: 'center', padding: 24 }}>
            No words yet.
          </Text>
        ) : (
          deck.words.map((w, i) => (
            <View key={w.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <View style={{ flex: 1 }}>
                <Text variant="body">
                  <Text variant="body" weight="bold" style={{ color: colors.ink }}>
                    {w.word}
                  </Text>
                  {w.part_of_speech && (
                    <Text variant="footnote" style={{ color: colors.ink3, fontStyle: 'italic' }}>
                      {'  '}
                      {w.part_of_speech}
                    </Text>
                  )}
                </Text>
                <Text variant="subhead" style={{ color: colors.ink2 }}>
                  {w.definition}
                </Text>
                {w.example ? (
                  <Text variant="footnote" style={{ color: colors.ink3, fontStyle: 'italic', marginTop: 2 }}>
                    {w.example}
                  </Text>
                ) : null}
              </View>
              <SpeakButton word={w.word} size={36} />
            </View>
          ))
        )}
      </View>
      {gate.sheet}
      {sheet && <ReasonSheet id={deck.id} hide={sheet === 'hide'} onClose={() => setSheet(null)} />}
    </ScrollView>
  );
}
