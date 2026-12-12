import { useLocalSearchParams } from 'expo-router';
import { Check, ChevronDown, X } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuestionImages, type Letter } from '@/components/arena/duel/images';
import { ArBtn, ArenaAvatar, ArenaPage, AText, Mono, Muted, seatName, Serif, toLobby } from '@/components/arena/parts';
import { useArena } from '@/components/arena/theme';
import { RichContent } from '@/components/practice/RichContent';
import { FORMAT_LABEL, SUBJECT_LABEL, useArenaReview, type ArenaReview, type ArenaSeat } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';

// A finished match, question by question (the API's spec 32.10; the web's
// screens/arena/Review): the key, the explanation, and both answers with
// their points and time.

type ReviewItem = ArenaReview['items'][number];
type SeatAnswer = ReviewItem['answers'][number];

const Gap = () => <View style={{ height: 12 }} />;

export default function ArenaReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  const review = useArenaReview(id);
  if (review.isPending)
    return (
      <ArenaPage title="Review">
        <Muted>Loading…</Muted>
      </ArenaPage>
    );
  if (review.isError)
    return (
      <ArenaPage title="Review">
        <View style={{ paddingVertical: 36 }}>
          <AText color={c.red} center>
            {describeError(review.error)}
          </AText>
        </View>
      </ArenaPage>
    );
  const { match: m, items } = review.data;
  const seats = m.seats as [ArenaSeat, ArenaSeat];
  const meSeat = m.you || 1;
  const me = seats[meSeat - 1]!;
  const them = seats[2 - meSeat]!;
  // Somebody else's match (from a player's page): neither side is "you".
  const own = m.you !== 0;
  return (
    <ArenaPage title="Review" scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(it) => `${it.game}-${it.index}`}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: insets.bottom + 28 }}
        initialNumToRender={3}
        windowSize={7}
        ListHeaderComponent={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 8, marginBottom: 20 }}>
            <View style={{ borderRadius: 4, backgroundColor: c.surface2, paddingHorizontal: 8, paddingVertical: 3 }}>
              <AText size={11} weight="bold" soft style={{ letterSpacing: 0.9, textTransform: 'uppercase' }}>
                {SUBJECT_LABEL[m.subject]} {FORMAT_LABEL[m.format]}
              </AText>
            </View>
            <View accessible accessibilityLabel={`${own ? 'You' : seatName(me)} ${me.total}, ${seatName(them)} ${them.total}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexShrink: 1 }}>
              <AText soft size={13} numberOfLines={1} style={{ flexShrink: 1 }}>
                {seatName(me)}
              </AText>
              <Serif size={15}>
                {me.total}–{them.total}
              </Serif>
              <AText soft size={13} numberOfLines={1} style={{ flexShrink: 1 }}>
                {seatName(them)}
              </AText>
            </View>
          </View>
        }
        ListEmptyComponent={<Muted>No question was answered in this match.</Muted>}
        ItemSeparatorComponent={Gap}
        ListFooterComponent={<ArBtn solid label="Play again" onPress={toLobby} style={{ marginTop: 28 }} />}
        renderItem={({ item }) => <Item it={item} bestOf={m.best_of} meSeat={meSeat} own={own} me={me} them={them} />}
      />
    </ArenaPage>
  );
}

function Item({ it, bestOf, meSeat, own, me, them }: { it: ReviewItem; bestOf: number; meSeat: number; own: boolean; me: ArenaSeat; them: ArenaSeat }) {
  const { c } = useArena();
  const { images, links } = useQuestionImages(it.question);
  const [open, setOpen] = useState(false);
  const mine = it.answers.find((a) => a.seat === meSeat);
  const theirs = it.answers.find((a) => a.seat !== meSeat);
  const letters = (['A', 'B', 'C', 'D'] as Letter[]).filter((l) => it.question.choices[l] !== undefined);
  return (
    <View style={{ borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Mono size={12} color={c.soft}>
          {bestOf === 3 ? `Game ${it.game}, Q` : 'Q'}
          {it.index + 1}
        </Mono>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Chip a={mine} label={own ? 'You' : seatName(me)} seat={own ? undefined : me} />
          <Chip a={theirs} label={seatName(them)} seat={them} />
        </View>
      </View>
      <View style={{ marginTop: 12 }}>
        {!!it.question.passage && (
          <View style={{ marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <RichContent text={it.question.passage} images={images} links={links} color={c.ink} fontSize={15} />
          </View>
        )}
        <RichContent text={it.question.stem} images={images} links={links} color={c.ink} fontSize={15} />
      </View>
      <View style={{ gap: 6, marginTop: 12 }}>
        {letters.map((l) => {
          const right = it.correct === l;
          const wrongMine = mine?.choice === l && !right;
          const said = [`Choice ${l}`, right && 'right answer', mine?.choice === l && (own ? (right ? 'your answer' : 'your wrong answer') : `${seatName(me)} chose this`), theirs?.choice === l && `${seatName(them)} chose this`].filter(Boolean).join(', ');
          return (
            <View key={l} accessible accessibilityLabel={said} style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 6, borderWidth: 1, borderColor: right ? c.green : wrongMine ? c.red : c.line, backgroundColor: right ? c.greenPale : wrongMine ? c.redPale : 'transparent', paddingHorizontal: 12, paddingVertical: 8 }}>
              <Mono size={12} color={c.soft}>
                {l}
              </Mono>
              <View style={{ flex: 1 }}>
                <RichContent text={it.question.choices[l]} images={images} links={links} displayMath color={c.ink} fontSize={14} />
              </View>
              {mine?.choice === l &&
                (own ? (
                  <AText size={11} weight="semiBold" soft>
                    you
                  </AText>
                ) : (
                  <ArenaAvatar player={me.player} bot={me.bot} size={18} />
                ))}
              {theirs?.choice === l && <ArenaAvatar player={them.player} bot={them.bot} size={18} />}
              {right && <Check size={16} color={c.green} />}
              {wrongMine && <X size={16} color={c.red} />}
            </View>
          );
        })}
      </View>
      {!!it.explanation && (
        <View style={{ marginTop: 4 }}>
          <Pressable onPress={() => setOpen(!open)} hitSlop={4} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel="Explanation" style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
            <AText size={13} weight="semiBold" soft>
              Explanation
            </AText>
            <ChevronDown size={14} color={c.soft} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
          </Pressable>
          {open && (
            <View style={{ borderRadius: 6, backgroundColor: c.surface2, padding: 12 }}>
              <RichContent text={it.explanation} images={images} links={links} color={c.ink} fontSize={14} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

/** One side's answer to a question: the points it earned and how long it took. */
function Chip({ a, label, seat }: { a?: SeatAnswer; label: string; seat?: ArenaSeat }) {
  const { c } = useArena();
  if (!a) return null;
  const points = a.correct ? `+${a.points}` : a.choice ? '0' : '—';
  const secs = `${(a.ms / 1000).toFixed(1)}s`;
  return (
    <View accessible accessibilityLabel={`${label}: ${a.correct ? `${a.points} points` : a.choice ? 'no points' : 'no answer'}, ${(a.ms / 1000).toFixed(1)} seconds`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: a.correct ? c.greenPale : c.surface2 }}>
      {seat && <ArenaAvatar player={seat.player} bot={seat.bot} size={14} />}
      <Serif size={13} color={a.correct ? c.green : c.soft}>
        {points}
      </Serif>
      <Mono size={11} color={a.correct ? c.green : c.soft}>
        {secs}
      </Mono>
    </View>
  );
}
