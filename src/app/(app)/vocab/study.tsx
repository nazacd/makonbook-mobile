import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Check, Sparkles, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { State, type Grade } from 'ts-fsrs';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Confetti } from '@/components/Confetti';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { Figure, SpeakButton } from '@/components/vocab/Game';
import { useColors, withAlpha, type Palette } from '@/design/colors';
import { springs } from '@/design/motion';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { useStudyDeck } from '@/lib/api/vocabSocial';
import { usePerson } from '@/lib/practice/hooks';
import { hasImage, imageUri } from '@/lib/vocab/files';
import { useRecordReview, useSettings, useVocabState, useVocabSync } from '@/lib/vocab/hooks';
import { activeLists, GRADES, newToday, preview, queue } from '@/lib/vocab/scheduler';
import type { VocabWord } from '@/lib/vocab/types';

// The four ratings in their own colours (Again red, Hard orange, Good green, Easy blue), tinted.
const GRADE_TONE: Record<number, { bg: keyof Palette; fg: keyof Palette }> = {
  1: { bg: 'badTint', fg: 'bad' },
  2: { bg: 'watchTint', fg: 'watch' },
  3: { bg: 'goodTint', fg: 'good' },
  4: { bg: 'infoTint', fg: 'info' },
};

// The word in the example sentence in bold: "abate" also in "abated".
function Example({ text, word }: { text: string; word: string }) {
  const colors = useColors();
  if (!text) return null;
  const stem = word.toLowerCase().replace(/e$/, '');
  const parts = text.split(/(\s+)/);
  return (
    <View style={{ marginTop: 12, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: colors.lineStrong }}>
      <Text variant="callout" style={{ color: colors.ink2, fontStyle: 'italic', lineHeight: 24 }}>
        {parts.map((p, i) =>
          stem.length > 2 && p.toLowerCase().replace(/^[^a-z]+/, '').startsWith(stem) ? (
            <Text key={i} variant="callout" weight="bold" style={{ color: colors.ink, lineHeight: 24 }}>
              {p}
            </Text>
          ) : (
            p
          ),
        )}
      </Text>
    </View>
  );
}

// A study session (the web's Study): cards due, then today's new words, one
// at a time. The student recalls the meaning, turns the card and says how
// well they knew it; FSRS decides when it comes back. Every rating is saved
// at once, so the session can be left at any point.
export default function StudyScreen() {
  const colors = useColors();
  const person = usePerson();
  const queryClient = useQueryClient();
  const deck = useStudyDeck();
  const state = useVocabState();
  const settings = useSettings();
  const record = useRecordReview();
  // Opened straight from a link before Words ever downloaded the deck.
  const needDeck = deck.isSuccess && deck.data == null;
  const sync = useVocabSync(needDeck);
  const [saveFailed, setSaveFailed] = useState(false);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const [newDone, setNewDone] = useState(0);
  // When the current card appeared: the time to answer runs from here to the rating.
  const [shownAt, setShownAt] = useState(() => Date.now());
  // "Now" for picking cards: refreshed after each rating, not on every render.
  const [now, setNow] = useState(() => new Date());

  const close = () => {
    void queryClient.invalidateQueries({ queryKey: ['vocab-sync', person] }); // upload what was studied
    router.back();
  };

  const closeButton = (
    <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Finish studying" style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Icon as={X} size={22} color={colors.ink} />
    </Pressable>
  );

  if (!deck.data || !state.data || !settings.data) {
    const failed = deck.isError || state.isError || settings.isError || (needDeck && sync.isError);
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flex: 1, paddingHorizontal: 20 }}>
            <View style={{ height: 52, flexDirection: 'row', alignItems: 'center' }}>{closeButton}</View>
            {failed ? (
              <View style={{ flex: 1, justifyContent: 'center', gap: 14, paddingBottom: 52 }}>
                <Notice tone="error" title="Couldn’t load your words" message={needDeck && sync.isError ? describeError(sync.error) : 'This phone couldn’t open the words it keeps. Open Words and pull down to fetch them again.'} />
                <Button label="Back to Words" onPress={close} />
              </View>
            ) : (
              <View style={{ gap: 14, paddingTop: 28 }}>
                <Skeleton height={340} radius={24} />
                <Skeleton height={52} radius={14} />
              </View>
            )}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const cards = state.data.cards;
  const s = { ...settings.data, active: activeLists(settings.data, deck.data, cards) };
  const newLeft = Math.max(0, s.newPerDay - newToday(state.data.log, now));
  const q = queue(deck.data, s.active, cards, now, newLeft);
  const word: VocabWord | undefined = q.due[0] ?? q.fresh[0] ?? q.soon[0];
  const left = q.due.length + q.fresh.length + q.soon.length;
  const card = word ? cards.get(word.id) : undefined;
  const gaps = preview(card, now);
  const progress = done + left > 0 ? done / (done + left) : 1;
  const waiting = [...q.due, ...q.soon];
  const counts = {
    fresh: q.fresh.length,
    learning: waiting.filter((w) => cards.get(w.id)?.state !== State.Review).length,
    review: waiting.filter((w) => cards.get(w.id)?.state === State.Review).length,
  };

  // at: when the student tapped the rating (taken in the press handler).
  const answer = async (rating: Grade, at: number) => {
    if (!word) return;
    setShown(false);
    const wasNew = !card;
    try {
      await record(word.id, card, rating, at - shownAt);
    } catch {
      setSaveFailed(true); // shown on screen; the session goes on
    }
    setDone((n) => n + 1);
    if (wasNew) setNewDone((n) => n + 1);
    setNow(new Date(at));
    setShownAt(at);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {!word && done > 0 && <Confetti />}
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flex: 1, paddingHorizontal: 20 }}>
          <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {closeButton}
            <View style={{ flex: 1 }}>
              <ProgressBar value={progress} accessibilityLabel={`${done} done, ${left} left`} />
            </View>
            <Text variant="subhead" weight="semiBold" style={{ color: colors.ink2, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' }}>
              {left} left
            </Text>
          </View>

          {saveFailed && <Notice tone="error" title="Answers aren’t being saved" message="This phone couldn’t keep your last answer. Check that it has space left." />}
          {!word ? (
            <Finish done={done} newDone={newDone} onClose={close} />
          ) : (
            <>
              <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 10, paddingBottom: 20 }} key={word.id}>
                {/* What is left, by kind; the kind of the card in hand is lit. */}
                <View accessible accessibilityLabel={`${counts.fresh} new, ${counts.learning} learning, ${counts.review} to review`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  <Chip label={`${counts.fresh} new`} tone={!card ? 'math' : 'neutral'} />
                  <Chip label={`${counts.learning} learning`} tone={card && card.state !== State.Review ? 'watch' : 'neutral'} />
                  <Chip label={`${counts.review} to review`} tone={card?.state === State.Review ? 'good' : 'neutral'} />
                </View>
                <FlipCard word={word} isNew={!card} shown={shown} onShow={() => setShown(true)} />
              </ScrollView>

              <View style={{ paddingBottom: 16, paddingTop: 8 }}>
                {shown ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {GRADES.map((g) => {
                      const tone = GRADE_TONE[g.rating]!;
                      return (
                        <Tappable
                          key={g.rating}
                          onPress={() => void answer(g.rating, Date.now())}
                          radius={14}
                          style={{ flex: 1 }}
                          surfaceStyle={{ height: 64, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: colors[tone.bg] }}
                          rippleColor={withAlpha(colors[tone.fg], 0.18)}
                          accessibilityRole="button"
                          accessibilityLabel={`${g.label}, comes back in ${gaps[g.rating]}`}>
                          <Text variant="callout" weight="bold" style={{ color: colors[tone.fg] }}>
                            {g.label}
                          </Text>
                          <Text variant="caption" style={{ color: colors[tone.fg], opacity: 0.8, fontVariant: ['tabular-nums'] }}>
                            {gaps[g.rating]}
                          </Text>
                        </Tappable>
                      );
                    })}
                  </View>
                ) : (
                  <Button label="Show answer" onPress={() => setShown(true)} />
                )}
              </View>
            </>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const FACE = { borderRadius: 24, borderWidth: 1, padding: 22, minHeight: 340 } as const;

/**
 * The card: the word alone on its front, and on its back the meaning, the
 * word in a sentence and its picture. A tap (or "Show answer") turns it over,
 * on a spring; with Reduce Motion it changes in place. Each face is drawn
 * only while it faces the reader, so nothing shows through mirrored.
 */
function FlipCard({ word, isNew, shown, onShow }: { word: VocabWord; isNew: boolean; shown: boolean; onShow: () => void }) {
  const colors = useColors();
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withSpring(shown ? 1 : 0, springs.default));
  }, [shown, turn]);
  const front = useAnimatedStyle(() => ({ opacity: turn.get() < 0.5 ? 1 : 0, transform: [{ perspective: 1200 }, { rotateY: `${interpolate(turn.get(), [0, 1], [0, 180])}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: turn.get() >= 0.5 ? 1 : 0, transform: [{ perspective: 1200 }, { rotateY: `${interpolate(turn.get(), [0, 1], [-180, 0])}deg` }] }));
  const face = { ...FACE, borderColor: colors.line, backgroundColor: colors.surface };
  const over = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;

  return (
    <View>
      {/* The face not in view lies over the other one, so the card is as tall as what is being read. */}
      <Animated.View style={[shown ? over : null, front]} pointerEvents={shown ? 'none' : 'auto'} accessibilityElementsHidden={shown} importantForAccessibility={shown ? 'no-hide-descendants' : 'auto'}>
        <Pressable onPress={onShow} accessibilityRole="button" accessibilityLabel={`${word.word}. Show the answer`} style={[face, { flex: shown ? 1 : undefined, alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ position: 'absolute', left: 18, right: 14, top: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {isNew ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon as={Sparkles} size={15} color={colors.accent} />
                <Text variant="subhead" weight="semiBold" style={{ color: colors.accent }}>
                  New word
                </Text>
              </View>
            ) : (
              <View />
            )}
            <SpeakButton word={word.word} />
          </View>
          {/* One line at its full size; a long word or phrase shrinks to fit instead of breaking. */}
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} maxFontSizeMultiplier={1.2} accessibilityRole="header" style={{ fontFamily: fonts.extraBold, fontSize: 44, lineHeight: 52, color: colors.ink, textAlign: 'center' }}>
            {word.word}
          </Text>
          {word.part_of_speech && (
            <Text variant="callout" style={{ color: colors.ink2, fontStyle: 'italic', marginTop: 4 }}>
              {word.part_of_speech}
            </Text>
          )}
          <Text variant="subhead" style={{ position: 'absolute', left: 16, right: 16, bottom: 18, textAlign: 'center', color: colors.ink3 }}>
            Say what it means, then turn the card
          </Text>
        </Pressable>
      </Animated.View>
      <Animated.View style={[shown ? null : over, back]} pointerEvents={shown ? 'auto' : 'none'} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
        <View style={[face, shown ? null : { flex: 1, overflow: 'hidden' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, color: colors.ink }}>
                {word.word}
              </Text>
              {word.part_of_speech && (
                <Text variant="footnote" style={{ color: colors.ink2, fontStyle: 'italic' }}>
                  {word.part_of_speech}
                </Text>
              )}
            </View>
            <SpeakButton word={word.word} />
          </View>
          <Text style={{ fontFamily: fonts.medium, fontSize: 20, lineHeight: 28, color: colors.ink, marginTop: 16 }}>{word.definition}</Text>
          <Example text={word.example} word={word.word} />
          {word.image && hasImage(word.image.file) && (
            <Image source={{ uri: imageUri(word.image.file) }} accessibilityIgnoresInvertColors style={{ width: '100%', aspectRatio: word.image.width / word.image.height, borderRadius: 14, maxHeight: 300, marginTop: 18 }} resizeMode="contain" />
          )}
        </View>
      </Animated.View>
    </View>
  );
}

// The end of a session, centred: a check, how many words (the confetti is the screen's).
function Finish({ done, newDone, onClose }: { done: number; newDone: number; onClose: () => void }) {
  const colors = useColors();
  return (
    <>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
        {done > 0 && (
          <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goodTint, marginBottom: 18 }}>
            <Icon as={Check} size={36} strokeWidth={2.4} color={colors.good} />
          </View>
        )}
        <Text variant="title" accessibilityRole="header" style={{ color: colors.ink, textAlign: 'center' }}>
          {done > 0 ? 'Well done' : 'Nothing to study'}
        </Text>
        <Text variant="body" style={{ color: colors.ink2, textAlign: 'center', marginTop: 10 }}>
          {done > 0 ? 'They come back when you’re about to forget them.' : 'No words are due. Come back later, or add a list.'}
        </Text>
        {done > 0 && (
          <View style={{ flexDirection: 'row', gap: 28, marginTop: 20 }}>
            <Figure value={String(done)} label={done === 1 ? 'word' : 'words'} />
            {newDone > 0 && <Figure value={String(newDone)} label="new" />}
          </View>
        )}
      </View>
      <View style={{ paddingBottom: 16, paddingTop: 8 }}>
        <Button label="Done" onPress={onClose} />
      </View>
    </>
  );
}
