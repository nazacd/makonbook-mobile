import { router } from 'expo-router';
import { RotateCcw, Trophy, Volume2, X } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useStudyDeck } from '@/lib/api/vocabSocial';
import { canSpeak, speak } from '@/lib/speak';
import { MIN_WORDS, pool } from '@/lib/vocab/games';
import { useSettings, useVocabState, useVocabSync } from '@/lib/vocab/hooks';
import { activeLists } from '@/lib/vocab/scheduler';
import type { VocabWord } from '@/lib/vocab/types';

// What the three word games share (the web's components/vocab/Game.tsx): the
// frame of a round, the gate that loads the person's words, the button that
// says a word, and the end of a round.

export type GameWords = { met: VocabWord[]; unmet: VocabWord[]; all: VocabWord[] };

/** The frame of a word game: a full screen with a way out, where the round stands, and the game below. */
export function GameFrame({ title, step, total, right, children }: { title: string; step?: number; total?: number; right?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const progress = step != null && total ? Math.min(1, step / total) : null;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: 16 }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Leave the game" style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
            <Icon as={X} size={22} color={colors.ink} />
          </Pressable>
          <Text variant="headline" numberOfLines={1} accessibilityRole="header" style={{ color: colors.ink, flex: 1 }}>
            {title}
          </Text>
          {right}
          {step != null && total != null && (
            <Text variant="subhead" weight="semiBold" accessibilityLabel={`${Math.min(step + 1, total)} of ${total}`} style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
              {Math.min(step + 1, total)} <Text variant="subhead" style={{ color: colors.ink3 }}>/ {total}</Text>
            </Text>
          )}
        </View>
        {progress != null && (
          <View style={{ paddingHorizontal: 16 }}>
            <ProgressBar value={progress} height={4} />
          </View>
        )}
        <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 }}>{children}</View>
      </SafeAreaView>
    </View>
  );
}

/**
 * Loads the person's words and hands them to the game once: the words of the
 * lists turned on, those met in the flashcards first. Too few words, and it
 * says what to do instead of starting.
 */
export function GameGate({ title, fits, children }: { title: string; fits?: (w: VocabWord) => boolean; children: (words: GameWords) => ReactNode }) {
  const colors = useColors();
  const deck = useStudyDeck();
  const state = useVocabState();
  const settings = useSettings();
  // Opened before Words ever downloaded the deck.
  const needDeck = deck.isSuccess && deck.data == null;
  const sync = useVocabSync(needDeck);

  if (!deck.data || !state.data || !settings.data) {
    const failed = deck.isError || state.isError || settings.isError || (needDeck && sync.isError);
    return (
      <GameFrame title={title}>
        {failed ? (
          <Notice tone="error" title="Couldn’t load your words" message="Open Words first, then come back to play." />
        ) : (
          <View style={{ gap: 14, paddingTop: 12 }}>
            <Skeleton height={120} radius={16} />
            <Skeleton height={56} radius={12} />
            <Skeleton height={56} radius={12} />
          </View>
        )}
      </GameFrame>
    );
  }

  const active = activeLists(settings.data, deck.data, state.data.cards);
  const from = pool(deck.data, active, state.data.cards);
  const usable = [...from.met, ...from.unmet].filter(fits ?? (() => true));
  if (usable.length < MIN_WORDS) {
    return (
      <GameFrame title={title}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 12 }}>
          <Text variant="title2" style={{ color: colors.ink, textAlign: 'center' }}>
            {active.length === 0 ? 'Pick a list first' : 'Not enough words yet'}
          </Text>
          <Text variant="body" style={{ color: colors.ink2, textAlign: 'center' }}>
            {active.length === 0 ? 'The games use the words of your lists. Turn one on in Words, then play.' : 'This game needs a few more words than your lists have for it. Add another list in Words.'}
          </Text>
          <Button label="Back to Words" onPress={() => router.back()} style={{ marginTop: 8 }} />
        </View>
      </GameFrame>
    );
  }
  return <>{children({ ...from, all: deck.data.lists.flatMap((l) => l.words) })}</>;
}

/** Says the word aloud; nothing in a build without the phone's voice. */
export function SpeakButton({ word, size = 40 }: { word: string; size?: number }) {
  const colors = useColors();
  if (!canSpeak()) return null;
  return (
    <Pressable
      onPress={() => speak(word)}
      hitSlop={(44 - size) / 2}
      accessibilityRole="button"
      accessibilityLabel={`Hear “${word}”`}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.accentTint : colors.surface })}>
      <Icon as={Volume2} size={size * 0.45} color={colors.accent} />
    </Pressable>
  );
}

/** A short shake for a wrong answer: a few steps, then still. (Nothing moves with Reduce Motion on.) */
export function useShake(on: boolean) {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  useEffect(() => {
    if (on && !reduceMotion) x.set(withSequence(withTiming(-7, { duration: 50 }), withTiming(7, { duration: 70 }), withTiming(-5, { duration: 70 }), withTiming(0, { duration: 60 })));
  }, [on, reduceMotion, x]);
  return style;
}

/** A figure with its word under it: the games' results, the session's end. */
export function Figure({ value, label }: { value: string; label: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} style={{ alignItems: 'center' }}>
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 30, lineHeight: 36, color: colors.ink, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        {label}
      </Text>
    </View>
  );
}

export type Missed = { word: VocabWord };

/** The end of a round: the result, whether it's a new best, the words to look at again, and another go. */
export function GameResult({ headline, detail, stats, newBest, missed, onAgain }: { headline: string; detail: string; stats: { value: string; label: string }[]; newBest: boolean; missed: Missed[]; onAgain: () => void }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: 'center', paddingTop: 16 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint, marginBottom: 14 }}>
            <Icon as={Trophy} size={34} color={colors.accent} />
          </View>
          <Text variant="title" accessibilityRole="header" style={{ color: colors.ink, textAlign: 'center' }}>
            {headline}
          </Text>
          <Text variant="body" style={{ color: colors.ink2, textAlign: 'center', marginTop: 6 }}>
            {detail}
          </Text>
          {newBest && (
            <View style={{ marginTop: 12 }}>
              <Chip label="New personal best" tone="watch" icon={Trophy} />
            </View>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 32, marginTop: 22 }}>
            {stats.map((s) => (
              <Figure key={s.label} value={s.value} label={s.label} />
            ))}
          </View>
        </View>
        {missed.length > 0 && (
          <View style={{ marginTop: 28, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
            <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
              Worth another look
            </Text>
            <View style={{ marginTop: 4 }}>
              {missed.map(({ word }, i) => (
                <View key={word.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="body" weight="bold" style={{ color: colors.ink }}>
                      {word.word}
                    </Text>
                    <Text variant="footnote" style={{ color: colors.ink2 }}>
                      {word.definition}
                    </Text>
                  </View>
                  <SpeakButton word={word.word} size={36} />
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
      <View style={{ gap: 8, paddingTop: 8 }}>
        <Button label="Play again" icon={RotateCcw} onPress={onAgain} />
        <Button label="Back to Words" variant="secondary" onPress={() => router.back()} />
      </View>
    </View>
  );
}
