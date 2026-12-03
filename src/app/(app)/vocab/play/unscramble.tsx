import * as Crypto from 'expo-crypto';
import { Delete, Lightbulb, SkipForward, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { GameFrame, GameGate, GameResult, SpeakButton, useShake, type GameWords } from '@/components/vocab/Game';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { useRecordGame } from '@/lib/api/vocabSocial';
import { usePerson } from '@/lib/practice/hooks';
import { speak } from '@/lib/speak';
import { GAMES, pickRound, saveResult, scramble, spellable } from '@/lib/vocab/games';
import type { VocabWord } from '@/lib/vocab/types';

const WORDS = 8;
const HINTS = 3;

type Item = { word: VocabWord; tiles: string[] };

// Unscramble: the meaning is shown, the word's letters are mixed. Tap the
// letters in order; a hint places the next letter (three a round), Skip shows
// the word. A word counts when it was built without a hint.
export default function UnscrambleScreen() {
  const [round, setRound] = useState(0);
  return (
    <GameGate title={GAMES.unscramble.title} fits={spellable}>
      {(words) => <Round key={round} from={words} onAgain={() => setRound((n) => n + 1)} />}
    </GameGate>
  );
}

function Round({ from, onAgain }: { from: GameWords; onAgain: () => void }) {
  const colors = useColors();
  const person = usePerson();
  const record = useRecordGame();
  const [startedAt] = useState(() => Date.now());
  const [items] = useState<Item[]>(() => pickRound(from, WORDS, spellable).map((word) => ({ word, tiles: scramble(word.word) })));
  const [at, setAt] = useState(0);
  // The tiles placed, by their position among the mixed letters.
  const [placed, setPlaced] = useState<number[]>([]);
  const [phase, setPhase] = useState<'play' | 'right' | 'wrong' | 'shown'>('play');
  const [hintsLeft, setHintsLeft] = useState(HINTS);
  const [helped, setHelped] = useState(false);
  const [clean, setClean] = useState(0);
  const [missed, setMissed] = useState<VocabWord[]>([]);
  const [result, setResult] = useState<{ newBest: boolean } | null>(null);
  const shake = useShake(phase === 'wrong');

  const item = items[at]!;
  const answer = item.word.word.toLowerCase();

  const next = async (cleanNow: number, missedNow: VocabWord[], when: number) => {
    if (at + 1 < items.length) {
      setAt(at + 1);
      setPlaced([]);
      setPhase('play');
      setHelped(false);
      return;
    }
    void record({ id: Crypto.randomUUID(), game: 'unscramble', score: cleanNow, total: items.length, mistakes: HINTS - hintsLeft, duration_ms: when - startedAt, missed: [...new Set(missedNow.map((w) => w.id))], played_at: new Date(when).toISOString() });
    const newBest = await saveResult(person, 'unscramble', cleanNow);
    haptics.success();
    setResult({ newBest });
  };

  const check = (tiles: number[], withHelp: boolean) => {
    if (tiles.length < answer.length) return;
    if (tiles.map((i) => item.tiles[i]).join('') === answer) {
      setPhase('right');
      speak(item.word.word);
      const cleanNow = clean + (withHelp ? 0 : 1);
      const missedNow = withHelp ? [...missed, item.word] : missed;
      setClean(cleanNow);
      setMissed(missedNow);
      setTimeout(() => void next(cleanNow, missedNow, Date.now()), 1100);
    } else {
      haptics.error();
      setPhase('wrong');
      setTimeout(() => {
        setPlaced([]);
        setPhase('play');
      }, 450);
    }
  };

  const place = (i: number) => {
    if (phase !== 'play' || placed.includes(i)) return;
    const tiles = [...placed, i];
    setPlaced(tiles);
    check(tiles, helped);
  };
  const back = () => phase === 'play' && setPlaced((p) => p.slice(0, -1));

  // A hint keeps the letters that are right so far and places the next one.
  const hint = () => {
    if (phase !== 'play' || hintsLeft === 0) return;
    let good = 0;
    while (good < placed.length && item.tiles[placed[good]!] === answer[good]) good++;
    const tiles = placed.slice(0, good);
    const i = item.tiles.findIndex((t, k) => t === answer[good] && !tiles.includes(k));
    if (i < 0) return;
    tiles.push(i);
    setHintsLeft(hintsLeft - 1);
    setHelped(true);
    setPlaced(tiles);
    check(tiles, true);
  };

  const skip = () => {
    if (phase !== 'play') return;
    setPhase('shown');
    const missedNow = [...missed, item.word];
    setMissed(missedNow);
    setTimeout(() => void next(clean, missedNow, Date.now()), 1700);
  };

  if (result) {
    return (
      <GameFrame title={GAMES.unscramble.title}>
        <GameResult
          headline={clean === items.length ? 'Every one, unaided' : clean >= items.length / 2 ? 'Nicely spelled' : 'Round done'}
          detail="A word counts when you build it without a hint."
          stats={[
            { value: `${clean}/${items.length}`, label: 'on your own' },
            { value: String(HINTS - hintsLeft), label: HINTS - hintsLeft === 1 ? 'hint used' : 'hints used' },
          ]}
          newBest={result.newBest}
          missed={[...new Map(missed.map((w) => [w.id, w])).values()].map((w) => ({ word: w }))}
          onAgain={onAgain}
        />
      </GameFrame>
    );
  }

  const letters = phase === 'shown' ? answer.split('') : placed.map((i) => item.tiles[i]!);
  const slot = phase === 'right' ? { edge: colors.good, fill: colors.goodTint, ink: colors.good } : phase === 'wrong' ? { edge: colors.bad, fill: colors.badTint, ink: colors.bad } : phase === 'shown' ? { edge: colors.watch, fill: colors.watchTint, ink: colors.watch } : { edge: colors.accent, fill: colors.accentTint, ink: colors.ink };
  // Long words: the slots narrow so the word stays on one line.
  const slotWidth = answer.length > 10 ? 22 : answer.length > 8 ? 28 : 36;

  return (
    <GameFrame title={GAMES.unscramble.title} step={at} total={items.length}>
      <ScrollView key={item.word.id} showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', paddingBottom: 12 }}>
        <View style={{ alignSelf: 'stretch', borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 20, alignItems: 'center' }}>
          {item.word.part_of_speech && (
            <Text variant="footnote" style={{ color: colors.ink3, fontStyle: 'italic' }}>
              {item.word.part_of_speech}
            </Text>
          )}
          <Text style={{ fontFamily: fonts.medium, fontSize: 19, lineHeight: 27, color: colors.ink, textAlign: 'center', marginTop: 4 }}>{item.word.definition}</Text>
        </View>

        <Animated.View accessible accessibilityLabel={`${letters.length} of ${answer.length} letters placed`} style={[{ flexDirection: 'row', justifyContent: 'center', gap: slotWidth > 22 ? 5 : 4, marginTop: 28 }, shake]}>
          {answer.split('').map((_, k) => (
            <View key={k} style={{ width: slotWidth, height: 48, borderRadius: 10, borderBottomWidth: 3, alignItems: 'center', justifyContent: 'center', borderBottomColor: letters[k] ? slot.edge : colors.lineStrong, backgroundColor: letters[k] ? slot.fill : colors.surface2 }}>
              <Text maxFontSizeMultiplier={1} style={{ fontFamily: fonts.extraBold, fontSize: slotWidth > 28 ? 22 : 17, lineHeight: 28, color: slot.ink, textTransform: 'uppercase' }}>
                {letters[k] ?? ''}
              </Text>
            </View>
          ))}
        </Animated.View>
        <View accessibilityLiveRegion="polite" style={{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
          {phase === 'right' ? (
            <>
              <Text variant="subhead" weight="bold" style={{ color: colors.good }}>
                {item.word.word}
              </Text>
              <SpeakButton word={item.word.word} size={32} />
            </>
          ) : phase === 'shown' ? (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              It was{' '}
              <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                {item.word.word}
              </Text>
            </Text>
          ) : (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {phase === 'wrong' ? 'Not quite. Try another order.' : 'Tap the letters in order.'}
            </Text>
          )}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 12, maxWidth: 340 }} accessibilityLabel="Letters">
          {item.tiles.map((t, i) => {
            const used = placed.includes(i) || phase === 'shown';
            return (
              <Pressable
                key={i}
                onPress={() => place(i)}
                disabled={used || phase !== 'play'}
                accessibilityRole="button"
                accessibilityLabel={`Letter ${t.toUpperCase()}`}
                accessibilityState={{ disabled: used }}
                // A key: it sits on a darker edge and goes down when pressed.
                style={({ pressed }) => ({ width: 50, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: used ? colors.surface2 : colors.primary, borderBottomWidth: used || pressed ? 0 : 3, borderBottomColor: colors.primaryDeep, transform: [{ translateY: pressed && !used ? 3 : 0 }, { scale: used ? 0.9 : 1 }] })}>
                <Text maxFontSizeMultiplier={1} style={{ fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 28, color: used ? 'transparent' : colors.onPrimary, textTransform: 'uppercase' }}>
                  {t}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 8 }}>
        <Control icon={Delete} label="Undo" onPress={back} disabled={phase !== 'play' || placed.length === 0} />
        <Control icon={Lightbulb} iconColor={colors.watch} label="Hint" count={hintsLeft} onPress={hint} disabled={phase !== 'play' || hintsLeft === 0} />
        <Control icon={SkipForward} label="Skip" onPress={skip} disabled={phase !== 'play'} quiet />
      </View>
    </GameFrame>
  );
}

/** One of the round's three helpers under the letters. */
function Control({ icon, iconColor, label, count, onPress, disabled, quiet = false }: { icon: LucideIcon; iconColor?: string; label: string; count?: number; onPress: () => void; disabled: boolean; quiet?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={count != null ? `${label}, ${count} left` : label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ height: 46, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, borderRadius: 14, borderWidth: quiet ? 0 : 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : quiet ? 'transparent' : colors.surface, opacity: disabled ? 0.4 : 1 })}>
      <Icon as={icon} size={17} color={iconColor ?? (quiet ? colors.ink2 : colors.ink)} />
      <Text variant="subhead" weight="semiBold" style={{ color: quiet ? colors.ink2 : colors.ink }}>
        {label}
      </Text>
      {count != null && (
        <Text variant="subhead" weight="semiBold" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
          {count}
        </Text>
      )}
    </Pressable>
  );
}
