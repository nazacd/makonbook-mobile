import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Calculator, Check, Flag, MessageSquare, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatPane } from '@/components/arena/ChatPane';
import { ArBtn, ArenaAvatar, ArIconBtn, AText, ClockRing, kindLabel, Label, Mono, NameLine, seatName, Serif, toLobby, useTimeLeft } from '@/components/arena/parts';
import { useArena } from '@/components/arena/theme';
import { CalculatorWidget } from '@/components/CalculatorWidget';
import { ModalSheet } from '@/components/ModalSheet';
import { RichContent } from '@/components/practice/RichContent';
import { FixedTextScale } from '@/components/Text';
import { error as errorHaptic, success as successHaptic } from '@/design/haptics';
import { FORMAT_LABEL, SUBJECT_LABEL, useAnswer, useArenaMatch, useResign, type ArenaMatch, type ArenaQuestion, type ArenaSeat } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { confirm } from '@/lib/confirm';

import { LETTERS, useQuestionImages, type Letter } from './images';

// A duel (the API's spec 32.4; the web's screens/arena/Duel): both seats see
// the same question at the same time; a right answer is worth 100 and up to
// 50 more for speed. The server runs the phases, keeps the clock and streams
// each change (the Arena's layout writes it into the match's query); this
// screen only draws the match it is given and sends a choice. A spectator
// (you = 0) sees it from the side.
//
// On a phone: the bar, the two seats with the clock between them, then the
// question, which scrolls by itself (an English passage is long), the
// choices under it, always in reach, and Submit at the bottom. Leaving does
// not end the match: the back gesture and Android's back key just leave.

export function Duel({ spectator = false }: { spectator?: boolean }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const match = useArenaMatch(id);
  const { c, stream } = useArena();
  const focused = useIsFocused();
  const m = match.data;
  const playing = m?.status === 'playing';
  const { refetch } = match;
  // The stream brings every change; while it is down, ask now and then.
  useEffect(() => {
    if (stream === 'open' || !playing) return;
    const t = setInterval(() => void refetch(), 2000);
    return () => clearInterval(t);
  }, [stream, playing, refetch]);
  // A player's match that ended: its result takes this screen's place.
  const over = !!m && m.status !== 'playing' && m.you !== 0 && !spectator;
  useEffect(() => {
    if (over && focused) router.replace({ pathname: '/arena/result/[id]', params: { id } });
  }, [over, focused, id]);
  if (match.isPending)
    return (
      <Screen>
        <View style={{ height: 48, justifyContent: 'center', paddingHorizontal: 8 }}>
          <ArIconBtn icon={ArrowLeft} label="Back to the Arena" onPress={toLobby} />
        </View>
      </Screen>
    );
  if (match.isError)
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 24 }}>
          <AText size={15} color={c.red} center>
            {describeError(match.error)}
          </AText>
          <ArBtn label="Back to the Arena" onPress={toLobby} />
        </View>
      </Screen>
    );
  return <Board m={match.data} />;
}

function Screen({ children }: { children: ReactNode }) {
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top }}>{children}</View>;
}

/** The two seats in the order a reader sees them: their own on the left. */
function sides(m: ArenaMatch): [ArenaSeat, ArenaSeat] {
  const [a, b] = m.seats as [ArenaSeat, ArenaSeat];
  return m.you === 2 ? [b, a] : [a, b];
}

function Board({ m }: { m: ArenaMatch }) {
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  const [calc, setCalc] = useState(false);
  const [chat, setChat] = useState(false);
  const resign = useResign(m.id);
  const [me, them] = sides(m);
  const player = m.you !== 0;
  const playing = m.status === 'playing';
  const math = m.subject === 'math';
  const onResign = () => confirm({ title: 'Resign this match?', message: 'Your opponent wins it.', confirm: 'Resign', destructive: true, onConfirm: () => resign.mutate() });
  const diff = me.points - them.points;
  const kind = kindLabel(m.kind);
  return (
    <Screen>
      {/* A timed screen, laid out for fixed sizes, like the tests. */}
      <FixedTextScale>
        <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 }}>
          <ArIconBtn icon={ArrowLeft} label={playing ? 'Leave. The match goes on if you leave' : 'Leave'} onPress={toLobby} />
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 10, rowGap: 0 }}>
            <Label>
              {SUBJECT_LABEL[m.subject]} {FORMAT_LABEL[m.format]}
            </Label>
            {!!kind && <Label>{kind}</Label>}
            {m.best_of === 3 && <Label>Game {m.game} of 3</Label>}
            {m.spectators > 0 && <Label style={{ color: c.brand }}>{m.spectators} watching</Label>}
          </View>
          <BarBtn icon={MessageSquare} label="Duel chat" on={chat} onPress={() => setChat(true)} />
          {player && playing && math && <BarBtn icon={Calculator} label="Calculator" on={calc} onPress={() => setCalc((v) => !v)} />}
          {player && playing && <BarBtn icon={Flag} label="Resign" disabled={resign.isPending} onPress={onResign} />}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10 }}>
          <Side seat={me} leader={diff > 0} you={player} bestOf={m.best_of} />
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Clock m={m} />
            <StatusPill diff={diff} spectator={!player} names={[seatName(me), seatName(them)]} />
          </View>
          <Side seat={them} leader={diff < 0} right bestOf={m.best_of} />
        </View>
        {resign.isError && (
          <AText size={13} color={c.red} center style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            {describeError(resign.error)}
          </AText>
        )}

        <View style={{ flex: 1 }}>
          {m.phase === 'countdown' && <Countdown m={m} />}
          {m.phase === 'break' && <Break m={m} me={me} them={them} />}
          {(m.phase === 'question' || m.phase === 'reveal') && m.question && <Question key={`${m.game}-${m.index}`} m={m} q={m.question} me={me} them={them} player={player} />}
          {!playing && !player && <SpectatorEnd m={m} />}
        </View>
      </FixedTextScale>

      {/* The mock tests' calculator, floating over the duel: dragged by its top, closed by its cross. */}
      {math && player && <CalculatorWidget visible={calc && playing} onClose={() => setCalc(false)} />}

      {chat && (
        <ModalSheet onClose={() => setChat(false)} height="66%" backgroundColor={c.surface} paddingBottom={insets.bottom}>
          <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 6, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <AText weight="semiBold" accessibilityRole="header">
              Duel chat
            </AText>
            <ArIconBtn icon={X} label="Close the chat" onPress={() => setChat(false)} />
          </View>
          <View style={{ flex: 1 }}>
            <ChatPane channel={`match-${m.id}`} note={player ? 'Spectator messages reach you at each reveal, not while you’re answering.' : 'The players see your messages between questions.'} />
          </View>
        </ModalSheet>
      )}
    </Screen>
  );
}

/** A button of the duel's bar; `on` while what it opens is open. */
function BarBtn({ icon: I, label, on = false, disabled = false, onPress }: { icon: LucideIcon; label: string; on?: boolean; disabled?: boolean; onPress: () => void }) {
  const { c } = useArena();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on, disabled }} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.brandFill : pressed ? c.surface2 : 'transparent' })}>
      <I size={18} strokeWidth={1.75} color={on ? c.white : c.soft} />
    </Pressable>
  );
}

function Side({ seat, leader, right = false, you = false, bestOf }: { seat: ArenaSeat; leader: boolean; right?: boolean; you?: boolean; bestOf: number }) {
  const { c } = useArena();
  return (
    <View accessible accessibilityLabel={`${seatName(seat)}${you ? ' (you)' : ''}, ${seat.points} points${bestOf === 3 ? `, ${seat.games_won} games won` : ''}`} style={{ flex: 1, flexDirection: right ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
      <ArenaAvatar player={seat.player} bot={seat.bot} size={36} ring={leader} />
      <View style={{ flex: 1, alignItems: right ? 'flex-end' : 'flex-start' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' }}>
          <NameLine player={seat.player} bot={seat.bot} size={11} weight="medium" small color={c.soft} />
          {you && (
            <AText size={11} soft>
              (you)
            </AText>
          )}
        </View>
        <Serif size={22} color={leader ? c.green : c.ink}>
          {seat.points}
        </Serif>
        {bestOf === 3 && (
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
            {[0, 1].map((i) => (
              <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i < seat.games_won ? c.green : c.line }} />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

/** The clock between the seats: the ring while a question is open, the seconds of a countdown, else nothing to count. */
function Clock({ m }: { m: ArenaMatch }) {
  const { c } = useArena();
  const leftMs = useTimeLeft(m.phase_ends_at);
  if (m.phase === 'question') return <ClockRing leftMs={leftMs} totalMs={m.seconds * 1000} />;
  return (
    <View style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
      <Mono size={13} color={c.soft}>
        {m.phase === 'countdown' ? Math.ceil(leftMs / 1000) : '—'}
      </Mono>
    </View>
  );
}

function StatusPill({ diff, spectator, names }: { diff: number; spectator: boolean; names: [string, string] }) {
  const { c } = useArena();
  const [text, bg, ink] = diff === 0 ? ['Tied', c.surface2, c.ink] : spectator ? [`${diff > 0 ? names[0] : names[1]} +${Math.abs(diff)}`, c.surface2, c.ink] : diff > 0 ? [`Leading +${diff}`, c.greenPale, c.green] : [`Behind ${-diff}`, c.redPale, c.red];
  return (
    <View style={{ maxWidth: 132, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: bg }}>
      <Serif size={13} color={ink} numberOfLines={1}>
        {text}
      </Serif>
    </View>
  );
}

function Countdown({ m }: { m: ArenaMatch }) {
  const { c } = useArena();
  const leftMs = useTimeLeft(m.phase_ends_at);
  return (
    <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center', paddingTop: 64, paddingHorizontal: 24 }}>
      <Label>{m.game > 1 ? `Game ${m.game}` : 'Get ready'}</Label>
      <Serif size={96} color={c.brand} style={{ marginTop: 8 }}>
        {Math.max(1, Math.ceil(leftMs / 1000))}
      </Serif>
      <AText soft center style={{ marginTop: 12 }}>
        {m.count} questions, {m.seconds} seconds each. Tap a choice, then Submit.
      </AText>
    </View>
  );
}

function Break({ m, me, them }: { m: ArenaMatch; me: ArenaSeat; them: ArenaSeat }) {
  const { c } = useArena();
  const leftMs = useTimeLeft(m.phase_ends_at);
  const g = m.games[m.game - 1];
  const a = g?.points[0] ?? 0;
  const b = g?.points[1] ?? 0;
  const [p1, p2] = m.you === 2 ? [b, a] : [a, b];
  const who = p1 === p2 ? 'Game drawn' : p1 > p2 ? `Game ${m.game} to ${m.you ? 'you' : seatName(me)}` : `Game ${m.game} to ${seatName(them)}`;
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: 56, paddingHorizontal: 24 }}>
      <Serif size={34} style={{ textAlign: 'center' }}>
        {who}
      </Serif>
      <Serif size={28} color={c.soft} style={{ marginTop: 8 }}>
        {p1}–{p2}
      </Serif>
      <AText soft style={{ marginTop: 20 }}>
        Next game in {Math.ceil(leftMs / 1000)} s
      </AText>
    </View>
  );
}

function Question({ m, q, me, them, player }: { m: ArenaMatch; q: ArenaQuestion; me: ArenaSeat; them: ArenaSeat; player: boolean }) {
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  const { images, links } = useQuestionImages(q);
  const answer = useAnswer(m.id);
  const [picked, setPicked] = useState<Letter | null>(null);
  const letters = LETTERS.filter((l) => q.choices[l] !== undefined);
  const reveal = m.phase === 'reveal' ? m.reveal : null;
  const mine = (me.choice as Letter | null) ?? null;
  const shown = mine ?? picked;
  const submitted = me.answered;
  const canAnswer = player && m.phase === 'question' && !submitted && !answer.isPending;
  const submit = () => {
    if (!canAnswer || !picked) return;
    answer.mutate({ game: m.game, index: m.index, choice: picked });
  };
  const myReveal = reveal?.answers.find((a) => a.seat === (m.you || 1));
  const theirReveal = reveal?.answers.find((a) => a.seat !== (m.you || 1));
  // Too late, or sent twice: the match as the server sends it says what counted.
  const quiet = answer.error instanceof ApiError && (answer.error.code === 'question_closed' || answer.error.code === 'already_answered');
  // Right or wrong is felt once, as it is revealed.
  const verdict = player && myReveal ? (myReveal.correct ? 'right' : 'wrong') : null;
  useEffect(() => {
    if (verdict === 'right') successHaptic();
    else if (verdict === 'wrong') errorHaptic();
  }, [verdict]);
  // A long question shows that it scrolls (Android keeps its bar; iOS shows it for a moment).
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    const t = setTimeout(() => scroll.current?.flashScrollIndicators(), 500);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingBottom: 8 }}>
        <Mono size={11} color={c.soft}>
          Question {m.index + 1} / {m.count}
        </Mono>
        {m.phase === 'question' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: them.answered ? c.green : c.soft }} />
            <AText size={11} color={them.answered ? c.green : c.soft} numberOfLines={1} style={{ flexShrink: 1 }}>
              {player ? (them.answered ? 'Opponent answered' : 'Opponent thinking…') : `${[me, them].filter((s) => s.answered).length} of 2 answered`}
            </AText>
          </View>
        )}
      </View>

      {/* The question scrolls by itself, so the choices stay where the thumb is. */}
      <ScrollView ref={scroll} style={{ flex: 1 }} persistentScrollbar contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <View style={{ borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface2, padding: 16 }}>
          {!!q.passage && (
            <View style={{ marginBottom: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <RichContent text={q.passage} images={images} links={links} color={c.ink} fontSize={15} />
            </View>
          )}
          <RichContent text={q.stem} images={images} links={links} color={c.ink} fontSize={15} />
        </View>
      </ScrollView>

      <View style={{ maxHeight: '55%', borderTopWidth: 1, borderTopColor: c.line }}>
        <ScrollView style={{ flexGrow: 0 }} accessibilityRole="radiogroup" accessibilityLabel="Choices" contentContainerStyle={{ gap: 6, paddingHorizontal: 16, paddingTop: 10, paddingBottom: player ? 10 : Math.max(insets.bottom, 10) + 2 }}>
          {letters.map((l) => {
            const correct = !!reveal && reveal.correct === l;
            const wrong = !!reveal && shown === l && !correct;
            const on = shown === l;
            const theirs = !!reveal && theirReveal?.choice === l;
            // A spectator sees who chose what on both sides.
            const firsts = !!reveal && !player && myReveal?.choice === l;
            return (
              <Pressable
                key={l}
                disabled={!canAnswer}
                onPress={() => setPicked(l)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: !canAnswer }}
                accessibilityLabel={`Choice ${l}${correct ? ', right answer' : wrong ? ', wrong' : ''}${theirs ? `, ${seatName(them)} chose this` : ''}${firsts ? `, ${seatName(me)} chose this` : ''}`}
                style={({ pressed }) => ({
                  minHeight: 48,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderRadius: 6,
                  borderWidth: on && !correct && !wrong ? 1.5 : 1,
                  borderColor: correct ? c.green : wrong ? c.red : on ? c.brand : c.line,
                  backgroundColor: correct ? c.greenPale : wrong ? c.redPale : on ? c.brandPale : pressed ? c.surface2 : 'transparent',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                })}>
                <Mono size={12} color={c.soft}>
                  {l}
                </Mono>
                <View style={{ flex: 1 }}>
                  <RichContent text={q.choices[l]} images={images} links={links} displayMath color={c.ink} fontSize={15} />
                </View>
                {firsts && <ArenaAvatar player={me.player} bot={me.bot} size={18} />}
                {theirs && <ArenaAvatar player={them.player} bot={them.bot} size={18} />}
                {correct && <Check size={18} color={c.green} />}
                {wrong && <X size={18} color={c.red} />}
              </Pressable>
            );
          })}
        </ScrollView>
        {!!reveal && player && myReveal && (
          <View pointerEvents="none" accessibilityLiveRegion="assertive" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              entering={ZoomIn.duration(320)}
              accessible
              accessibilityLabel={myReveal.correct ? 'Right' : myReveal.choice ? 'Wrong' : 'Time ran out'}
              style={{ width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: myReveal.correct ? c.greenPale : c.redPale, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
              {myReveal.correct ? <Check size={34} strokeWidth={2.5} color={c.green} /> : <X size={34} strokeWidth={2.5} color={c.red} />}
            </Animated.View>
            <Animated.View entering={FadeInDown.duration(400)} style={{ marginTop: 8, alignItems: 'center', borderRadius: 6, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: c.surface }}>
              <Serif size={20} color={myReveal.correct ? c.green : c.soft}>
                {myReveal.correct ? `+${myReveal.points}` : myReveal.choice ? '+0' : 'Time'}
              </Serif>
              <AText size={12} soft>
                {theirReveal?.correct ? 'Opponent got it right' : 'Opponent missed it'}
              </AText>
            </Animated.View>
          </View>
        )}
      </View>

      {player && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 10) + 2 }}>
          <ArBtn
            solid={canAnswer && !!picked}
            disabled={!canAnswer || !picked}
            label={m.phase === 'reveal' ? (myReveal?.correct ? 'Right' : 'Next question coming') : submitted ? `Submitted. Waiting for ${seatName(them)}` : answer.isPending ? 'Sending…' : 'Submit'}
            onPress={submit}
          />
          {answer.isError && !quiet && (
            <AText size={12} color={c.red} center style={{ marginTop: 6 }}>
              {describeError(answer.error)}
            </AText>
          )}
        </View>
      )}
    </View>
  );
}

function SpectatorEnd({ m }: { m: ArenaMatch }) {
  const { c } = useArena();
  const [a, b] = m.seats as [ArenaSeat, ArenaSeat];
  const winner = m.result === 1 ? a : m.result === 2 ? b : null;
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: 56, paddingHorizontal: 24 }}>
      <Serif size={34} style={{ textAlign: 'center' }}>
        {winner ? `${seatName(winner)} won` : 'A draw'}
      </Serif>
      <Serif size={26} color={c.soft} style={{ marginTop: 8 }}>
        {a.total}–{b.total}
      </Serif>
      <ArBtn label="Back to the Arena" onPress={toLobby} style={{ marginTop: 24 }} />
    </View>
  );
}
