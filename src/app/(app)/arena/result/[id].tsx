import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useEffect } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useReducedMotion, withDelay, withSequence, withTiming, ZoomIn, type EntryExitAnimationFunction } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArBtn, ART, AText, BotBadge, kindLabel, Label, Serif, TeacherBadge, toLobby } from '@/components/arena/parts';
import { usePrefs } from '@/components/arena/Setup';
import { useArena } from '@/components/arena/theme';
import { useArenaMatch, useArenaMe, useJoinQueue, usePlayBot, type ArenaSeat } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';
import { gamificationKey } from '@/lib/api/gamification';
import { cupOfMatch } from '@/lib/arena/stream';
import { usePerson } from '@/lib/practice/hooks';

// After a match (the API's spec 32.2; the web's screens/arena/Result): who
// won, the score, the rating's change, and on to the review, another match
// (a cup's: back to the cup), or the lobby.

export default function ArenaResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  const match = useArenaMatch(id);
  const [prefs] = usePrefs();
  const queue = useJoinQueue();
  const bot = usePlayBot();
  const myCup = useArenaMe().data?.cup?.id;
  const focused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const person = usePerson();
  const m = match.data;
  // Still being played: this is the duel's place.
  const playing = m?.status === 'playing';
  useEffect(() => {
    if (playing && focused) router.replace({ pathname: '/arena/duel/[id]', params: { id } });
  }, [playing, focused, id]);
  // A match earns XP (the API's spec 32.4): the level, the quests and the toasts are read again.
  const stored = !!m && !playing;
  useEffect(() => {
    if (stored) void queryClient.invalidateQueries({ queryKey: gamificationKey(person) });
  }, [stored, queryClient, person]);

  if (match.isPending || playing) return <View style={{ flex: 1, backgroundColor: c.canvas }} />;
  if (match.isError)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 24, backgroundColor: c.canvas }}>
        <AText size={15} color={c.red} center>
          {describeError(match.error)}
        </AText>
        <ArBtn label="Home" accessibilityLabel="Back to the Arena" onPress={toLobby} />
      </View>
    );
  const seats = match.data.seats as [ArenaSeat, ArenaSeat];
  const ended = match.data;
  const meIdx = ended.you === 2 ? 1 : 0;
  const me = seats[meIdx]!;
  const them = seats[1 - meIdx]!;
  const outcome = ended.status === 'aborted' ? 'aborted' : ended.result === 0 ? 'draw' : ended.result === me.seat ? 'won' : 'lost';
  const delta = me.rating_after != null ? me.rating_after - me.rating : null;
  const toDuel = (to: string) => router.replace({ pathname: '/arena/duel/[id]', params: { id: to } });
  const again = () => {
    if (ended.kind === 'bot' && them.bot) {
      bot.mutate({ code: them.bot.code, input: { subject: ended.subject, format: ended.format, best_of: ended.best_of, topics: ended.topics, ...(ended.format === 'custom' ? { questions: ended.questions, seconds: ended.seconds } : {}) } }, { onSuccess: (n) => toDuel(n.id) });
    } else if (ended.format !== 'custom') {
      // A match found at once is opened from here: the layout follows the stream's finds only from Play and the search.
      queue.mutate({ subject: ended.subject, format: ended.format, best_of: ended.best_of, ranked: ended.kind === 'ranked', topics: ended.topics, bots: prefs.bots }, { onSuccess: (st) => (st.match_id ? toDuel(st.match_id) : router.replace('/arena/search')) });
    } else toLobby();
  };
  const toCup = () => {
    const cup = cupOfMatch(ended.id) ?? myCup;
    // The cup's page takes the result's place; without one, the Cups tab does.
    if (cup) return router.replace({ pathname: '/arena/cups/[id]', params: { id: cup } });
    if (router.canDismiss()) router.dismissAll();
    router.replace('/arena/cups');
  };
  const busy = queue.isPending || bot.isPending;
  const kind = ended.kind === 'cup' ? 'Cup match' : kindLabel(ended.kind);
  const art = outcome === 'won' ? 148 : 112;
  const theirName = them.player?.name ?? them.bot?.name;
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
        {outcome !== 'aborted' && (
          <Animated.View entering={ZoomIn.duration(320)} style={{ width: art, height: art, marginBottom: 16, borderRadius: 14, overflow: 'hidden', backgroundColor: '#120c1d' }}>
            <Image source={outcome === 'won' ? ART.win : ART.again} style={{ flex: 1 }} contentFit="cover" aria-hidden />
          </Animated.View>
        )}
        {!!kind && <Label style={{ letterSpacing: 1.5 }}>{kind}</Label>}
        <Animated.View entering={ZoomIn.duration(320)} accessibilityRole="header" style={{ marginTop: 8 }}>
          <Serif size={46} color={outcome === 'won' ? c.green : outcome === 'lost' ? c.red : c.ink} style={{ textAlign: 'center' }}>
            {outcome === 'won' ? 'You won' : outcome === 'lost' ? 'You lost' : outcome === 'draw' ? 'Draw' : 'Called off'}
          </Serif>
        </Animated.View>
        {(me.resigned || them.resigned) && (
          <AText soft size={13} center style={{ marginTop: 4 }}>
            {me.resigned ? 'You resigned' : `${theirName ?? 'Your opponent'} resigned`}
          </AText>
        )}

        {/* Both sides on one line: the names over the scores (bottom-aligned, however long a name), the dash between the scores. */}
        <View accessible accessibilityLabel={`You ${me.total}, ${theirName ?? 'A former player'} ${them.total}`} style={{ flexDirection: 'row', alignItems: 'flex-end', width: '100%', maxWidth: 400, marginTop: 28 }}>
          <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <Label>You</Label>
            <Serif size={44} color={outcome === 'won' ? c.brand : c.ink}>
              {me.total}
            </Serif>
          </View>
          <View style={{ width: 40, alignItems: 'center', paddingBottom: 26 }}>
            <View style={{ width: 20, height: 1, backgroundColor: c.soft, opacity: 0.6 }} />
          </View>
          <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6, rowGap: 4 }}>
              <Label style={{ textAlign: 'center' }}>{theirName ?? 'A former player'}</Label>
              {them.player?.teacher && <TeacherBadge small />}
              {them.bot && <BotBadge small />}
            </View>
            <Serif size={44} color={outcome === 'lost' ? c.brand : c.soft}>
              {them.total}
            </Serif>
          </View>
        </View>
        {ended.best_of === 3 && (
          <AText soft size={13} style={{ marginTop: 12 }}>
            Games {me.games_won}–{them.games_won}
          </AText>
        )}
        {delta != null && (
          <View accessible accessibilityLabel={`Rating ${me.rating} to ${me.rating_after}, ${delta >= 0 ? `up ${delta}` : `down ${-delta}`}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16 }}>
            <AText soft>Rating</AText>
            <Serif size={16}>{me.rating}</Serif>
            <ArrowRight size={13} color={c.soft} />
            <Serif size={16}>{me.rating_after}</Serif>
            <AText weight="bold" color={delta >= 0 ? c.green : c.red}>
              {delta >= 0 ? `+${delta}` : delta}
            </AText>
          </View>
        )}

        <View style={{ width: '100%', maxWidth: 362, gap: 10, marginTop: 32 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ArBtn label="Review" accessibilityLabel="Review the questions" onPress={() => router.push({ pathname: '/arena/review/[id]', params: { id: ended.id } })} style={{ flex: 1 }} />
            {ended.kind === 'cup' ? <ArBtn label="Back to the cup" onPress={toCup} style={{ flex: 1 }} /> : <ArBtn label={busy ? 'Starting' : ended.kind === 'bot' ? 'Rematch' : 'New match'} busy={busy} onPress={again} style={{ flex: 1 }} />}
          </View>
          <ArBtn label="Home" accessibilityLabel="Home: back to the Arena" onPress={toLobby} />
        </View>
        {(queue.isError || bot.isError) && (
          <AText size={13} color={c.red} center style={{ marginTop: 12 }}>
            {describeError(queue.error ?? bot.error)}
          </AText>
        )}
      </ScrollView>
      {outcome === 'won' && !reduceMotion && <Confetti />}
    </View>
  );
}

// The web's confetti drifts up for ever; here each dot rises once and is gone (nothing animates without end).
function rise(travel: number, delay: number): EntryExitAnimationFunction {
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: 0 }] },
      animations: {
        opacity: withDelay(delay, withSequence(withTiming(0.75, { duration: 250 }), withDelay(2200, withTiming(0, { duration: 900 })))),
        transform: [{ translateY: withDelay(delay, withTiming(-travel, { duration: 3400, easing: Easing.linear })) }],
      },
    };
  };
}

function Confetti() {
  const { c } = useArena();
  const { height } = useWindowDimensions();
  const colors = [c.gold, c.brand, c.red];
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {Array.from({ length: 22 }, (_, i) => (
        <Animated.View key={i} entering={rise(height * (0.45 + ((i * 53) % 40) / 100), i * 70)} style={{ position: 'absolute', left: `${(i * 37) % 100}%`, bottom: ((i * 53) % 40) * 3, width: 5, height: 5, borderRadius: 2.5, opacity: 0, backgroundColor: colors[i % 3] }} />
      ))}
    </View>
  );
}
