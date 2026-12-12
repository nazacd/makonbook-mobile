import { useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { ART, ArenaAvatar, ArenaPage, ArLine, ArtBanner, AText, Mono, Muted, NameLine, Seg, Serif, TierEmblem } from '@/components/arena/parts';
import { usePrefs } from '@/components/arena/Setup';
import { ArRefresh, Note, openPlayer, RowBtn, SearchField, usePull, useSettled } from '@/components/arena/social/parts';
import { useArena } from '@/components/arena/theme';
import { useLeaderboard, type ArenaBoard, type Subject } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';

// The leaderboard (the API's spec 32.1; the web's screens/arena/Ranks): the
// ranked players of a subject, 50 a page with Previous and Next as on the
// web; a search by name or username, and Show me to jump to one's own page
// of it. The phone also offers the board of the reader and their friends
// (the API's `scope=friends`; a place there is still the place among
// everyone).

const PAGE = 50;
type Row = ArenaBoard['rows'][number];
type Scope = 'global' | 'friends';

export default function ArenaRanks() {
  const { c } = useArena();
  const [prefs] = usePrefs();
  const [subject, setSubject] = useState<Subject>(prefs.subject);
  const [scope, setScope] = useState<Scope>('global');
  const [text, setText] = useState('');
  const [q, setQ] = useSettled(text);
  const [offset, setOffset] = useState(0);
  const list = useRef<FlatList<Row>>(null);
  const board = useLeaderboard(subject, scope, q, q ? 0 : offset);
  const [pulling, pull] = usePull(() => board.refetch());
  const b = board.data;
  const myRank = b?.me?.rank ?? null;
  const pageOf = (rank: number) => Math.floor((rank - 1) / PAGE) * PAGE;
  const turn = (to: number) => {
    setOffset(to);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const rows = b?.rows ?? [];
  const paged = !!b && !q && b.total > PAGE;

  const header = (
    <View>
      <ArtBanner
        art={ART.ranks}
        title="Leaderboard"
        minHeight={130}
        sub={!b ? ' ' : scope === 'friends' ? 'You and your friends, by rating.' : myRank ? `You are #${myRank} of ${b.total}` : `${b.total} ranked players. Play a ranked match to get a place.`}
      />
      <Seg
        label="Subject"
        style={{ marginTop: 20 }}
        value={subject}
        onChange={(s) => {
          setSubject(s);
          turn(0);
        }}
        options={[
          { value: 'math', label: 'Math' },
          { value: 'english', label: 'English' },
        ]}
      />
      <Seg
        small
        label="Whose board"
        style={{ marginTop: 8 }}
        value={scope}
        onChange={(s) => {
          setScope(s);
          turn(0);
        }}
        options={[
          { value: 'global', label: 'Everyone' },
          { value: 'friends', label: 'Friends' },
        ]}
      />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <SearchField value={text} onChange={setText} placeholder="By name or username" label="Search players" style={{ flex: 1 }} />
        <RowBtn
          label="Show me"
          accessibilityLabel="Show my place on the board"
          disabled={!myRank}
          style={{ height: 44, paddingHorizontal: 14 }}
          onPress={() => {
            setText('');
            setQ('');
            setScope('global');
            turn(pageOf(myRank!));
          }}
        />
      </View>
      {board.isError && !!b && <Note>{describeError(board.error)}</Note>}
      {rows.length > 0 && <ArLine style={{ marginTop: 16 }} />}
    </View>
  );

  const empty = !b ? (
    board.isError ? (
      <Note style={{ marginTop: 24 }}>{describeError(board.error)}</Note>
    ) : (
      <Muted>Loading…</Muted>
    )
  ) : (
    <Muted>{q ? 'Nobody by that name on the board.' : scope === 'friends' ? 'None of your friends has played a ranked match yet.' : 'Nobody has played a ranked match yet. Be the first.'}</Muted>
  );

  const footer =
    rows.length > 0 ? (
      <View>
        <ArLine />
        {paged && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 16 }}>
            <RowBtn label="Previous" accessibilityLabel="The previous 50 players" disabled={offset === 0} onPress={() => turn(Math.max(0, offset - PAGE))} style={{ height: 44, paddingHorizontal: 16 }} />
            <AText soft size={13}>
              {offset + 1}–{Math.min(b.total, offset + PAGE)} of {b.total}
            </AText>
            <RowBtn label="Next" accessibilityLabel="The next 50 players" disabled={offset + PAGE >= b.total} onPress={() => turn(offset + PAGE)} style={{ height: 44, paddingHorizontal: 16 }} />
          </View>
        )}
      </View>
    ) : null;

  return (
    <ArenaPage tab="ranks" scroll={false}>
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(r) => String(r.player.id)}
        renderItem={({ item: r }) => {
          // The reader's own row (the web's test: the same place and the same rating).
          const mine = myRank === r.rank && b?.me?.rating === r.rating;
          return (
            <Pressable
              onPress={() => openPlayer(r.player.id)}
              accessibilityRole="button"
              accessibilityLabel={`Place ${r.rank}, ${r.player.name}${r.player.teacher ? ', teacher' : ''}${mine ? ', you' : ''}. ${r.tier}, rating ${r.rating}. ${r.wins} won, ${r.losses} lost${r.draws ? `, ${r.draws} drawn` : ''}`}
              style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, paddingVertical: 8, backgroundColor: mine ? c.brandPale : pressed ? c.surface2 : 'transparent' })}>
              <Mono size={13} color={c.soft} style={{ width: 36, textAlign: 'right' }}>
                {r.rank}
              </Mono>
              <ArenaAvatar player={r.player} size={28} />
              <View style={{ flex: 1 }}>
                <NameLine player={r.player} small />
                <Mono size={11} color={c.soft}>
                  {r.wins}W {r.losses}L{r.draws ? ` ${r.draws}D` : ''}
                </Mono>
              </View>
              <TierEmblem tier={r.tier} size={24} />
              <Serif size={18} style={{ minWidth: 46, textAlign: 'right' }}>
                {r.rating}
              </Serif>
            </Pressable>
          );
        }}
        ItemSeparatorComponent={ArLine}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<ArRefresh refreshing={pulling} onRefresh={pull} />}
      />
    </ArenaPage>
  );
}
