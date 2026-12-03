import * as Crypto from 'expo-crypto';
import { Timer } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { GameFrame, GameGate, GameResult, useShake, type GameWords } from '@/components/vocab/Game';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useRecordGame } from '@/lib/api/vocabSocial';
import { useFastNow } from '@/lib/clock';
import { usePerson } from '@/lib/practice/hooks';
import { clock, GAMES, pickRound, saveResult, shuffle } from '@/lib/vocab/games';
import type { VocabWord } from '@/lib/vocab/types';

const PER_BOARD = 5;
const BOARDS = 2;
const PENALTY_MS = 5000;

type Board = { words: VocabWord[]; meanings: VocabWord[] };

// Pairs: five words and their five meanings, mixed. Tap a word and its
// meaning (either first) to join them; a wrong pair shakes and costs five
// seconds. Two boards, against the clock: the best time is kept.
export default function PairsScreen() {
  const [round, setRound] = useState(0);
  return <GameGate title={GAMES.pairs.title}>{(words) => <Round key={round} from={words} onAgain={() => setRound((n) => n + 1)} />}</GameGate>;
}

function Round({ from, onAgain }: { from: GameWords; onAgain: () => void }) {
  const colors = useColors();
  const person = usePerson();
  const record = useRecordGame();
  const [boards] = useState<Board[]>(() => {
    const picked = pickRound(from, PER_BOARD * BOARDS);
    const out: Board[] = [];
    for (let i = 0; i + PER_BOARD <= picked.length; i += PER_BOARD) {
      const words = picked.slice(i, i + PER_BOARD);
      out.push({ words, meanings: shuffle(words) });
    }
    return out;
  });
  const [at, setAt] = useState(0);
  const [word, setWord] = useState<string | null>(null);
  const [meaning, setMeaning] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrong, setWrong] = useState<[string, string] | null>(null);
  const [mistakes, setMistakes] = useState<VocabWord[]>([]);
  const [startedAt] = useState(() => Date.now());
  const [result, setResult] = useState<{ ms: number; newBest: boolean } | null>(null);
  const now = useFastNow();

  const board = boards[at]!;
  const total = boards.length * PER_BOARD;
  const done = at * PER_BOARD + matched.length;
  const elapsed = result ? result.ms : Math.max(0, now - startedAt) + mistakes.length * PENALTY_MS;

  const finish = async (finishedAt: number) => {
    const ms = finishedAt - startedAt + mistakes.length * PENALTY_MS;
    const missed = [...new Set(mistakes.map((w) => w.id))];
    void record({ id: Crypto.randomUUID(), game: 'pairs', score: total - missed.length, total, mistakes: mistakes.length, duration_ms: finishedAt - startedAt, missed, played_at: new Date(finishedAt).toISOString() });
    const newBest = await saveResult(person, 'pairs', ms, true);
    haptics.success();
    setResult({ ms, newBest });
  };

  const tryPair = (w: string, m: string, tappedAt: number) => {
    if (w === m) {
      const next = [...matched, w];
      setMatched(next);
      setWord(null);
      setMeaning(null);
      if (next.length === board.words.length) {
        setTimeout(() => {
          if (at + 1 < boards.length) {
            setAt(at + 1);
            setMatched([]);
          } else {
            void finish(tappedAt);
          }
        }, 450);
      }
      return;
    }
    haptics.error();
    setWrong([w, m]);
    const missed = board.words.find((x) => x.id === w);
    if (missed) setMistakes((list) => [...list, missed]);
    setTimeout(() => {
      setWrong(null);
      setWord(null);
      setMeaning(null);
    }, 420);
  };

  const pick = (side: 'word' | 'meaning', id: string, tappedAt: number) => {
    if (wrong || matched.includes(id)) return;
    if (side === 'word') {
      setWord(id);
      if (meaning) tryPair(id, meaning, tappedAt);
    } else {
      setMeaning(id);
      if (word) tryPair(word, id, tappedAt);
    }
  };

  if (result) {
    const unique = [...new Map(mistakes.map((w) => [w.id, w])).values()];
    return (
      <GameFrame title={GAMES.pairs.title}>
        <GameResult
          headline={mistakes.length === 0 ? 'A clean sweep' : 'All joined up'}
          detail={mistakes.length === 0 ? 'Every pair right the first time.' : `Each wrong pair added ${PENALTY_MS / 1000} seconds.`}
          stats={[
            { value: clock(result.ms), label: 'your time' },
            { value: String(total), label: 'pairs' },
            { value: String(mistakes.length), label: mistakes.length === 1 ? 'wrong pair' : 'wrong pairs' },
          ]}
          newBest={result.newBest}
          missed={unique.map((w) => ({ word: w }))}
          onAgain={onAgain}
        />
      </GameFrame>
    );
  }

  const tile = (side: 'word' | 'meaning', w: VocabWord) => (
    <Tile
      key={w.id}
      side={side}
      label={side === 'word' ? w.word : w.definition}
      state={matched.includes(w.id) ? 'matched' : wrong != null && (side === 'word' ? wrong[0] : wrong[1]) === w.id ? 'wrong' : (side === 'word' ? word : meaning) === w.id ? 'selected' : 'idle'}
      onPress={() => pick(side, w.id, Date.now())}
    />
  );

  return (
    <GameFrame
      title={GAMES.pairs.title}
      step={done}
      total={total}
      right={
        <View accessible accessibilityLabel={`Time ${clock(elapsed)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, backgroundColor: colors.surface2, paddingHorizontal: 10, height: 28 }}>
          <Icon as={Timer} size={14} color={colors.ink3} />
          <Text variant="subhead" weight="semiBold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
            {clock(elapsed)}
          </Text>
        </View>
      }>
      <Text variant="subhead" style={{ color: colors.ink2, marginBottom: 12 }}>
        Join each word to its meaning.
      </Text>
      <ScrollView key={at} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', gap: 10, paddingBottom: 12 }}>
        <View style={{ flex: 2, gap: 10 }} accessibilityLabel="Words">
          {board.words.map((w) => tile('word', w))}
        </View>
        <View style={{ flex: 3, gap: 10 }} accessibilityLabel="Meanings">
          {board.meanings.map((w) => tile('meaning', w))}
        </View>
      </ScrollView>
    </GameFrame>
  );
}

type TileState = 'idle' | 'selected' | 'matched' | 'wrong';

/** A word or a meaning to join. Every tile of a board is as tall as the others, so the two columns line up. */
function Tile({ side, label, state, onPress }: { side: 'word' | 'meaning'; label: string; state: TileState; onPress: () => void }) {
  const colors = useColors();
  const shake = useShake(state === 'wrong');
  const border = state === 'matched' ? colors.good : state === 'wrong' ? colors.bad : state === 'selected' ? colors.accent : colors.line;
  const fill = state === 'matched' ? colors.goodTint : state === 'wrong' ? colors.badTint : state === 'selected' ? colors.accentTint : colors.surface;
  const ink = state === 'matched' ? colors.good : state === 'wrong' ? colors.bad : colors.ink;
  return (
    <Animated.View style={[{ opacity: state === 'matched' ? 0.55 : 1 }, shake]}>
      <Pressable
        onPress={onPress}
        disabled={state === 'matched'}
        accessibilityRole="button"
        accessibilityState={{ selected: state === 'selected', disabled: state === 'matched' }}
        accessibilityLabel={label}
        style={({ pressed }) => ({ height: 92, justifyContent: 'center', alignItems: side === 'word' ? 'center' : 'flex-start', borderRadius: 14, borderWidth: state === 'idle' ? 1 : 2, borderColor: border, backgroundColor: pressed && state === 'idle' ? colors.surface2 : fill, paddingHorizontal: 12 })}>
        {side === 'word' ? (
          <Text variant="headline" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color: ink, textAlign: 'center' }}>
            {label}
          </Text>
        ) : (
          <Text variant="footnote" numberOfLines={4} style={{ color: ink }}>
            {label}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}
