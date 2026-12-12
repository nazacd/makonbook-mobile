import { router } from 'expo-router';
import { Check, ChevronRight, Eye, MessageSquare, Swords, UserPlus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Challenge } from '@/components/arena/Challenge';
import { ART, ArenaPage, ArtBanner, AText, Muted, StreamNotice } from '@/components/arena/parts';
import { Lines, Note, Nothing, PersonRow, RowBtn, SearchField, Section, SquareBtn, usePull, useSettled } from '@/components/arena/social/parts';
import { useArena } from '@/components/arena/theme';
import { useBefriend, useFriends, useSearchPlayers, useUnblock, useUnfriend, type ArenaCard } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';

// Friends (the API's spec 32.6; the web's screens/arena/Friends): find
// players, requests both ways, friends with what they're doing (challenge,
// message, watch), and whom you blocked. Play a friend (a room and its code)
// is not a tab on the phone: it is reached from here and from Play.

const ratings = (r: { [key: string]: number }) => `Math ${r.math}, English ${r.english}`;

export default function ArenaFriends() {
  const { c } = useArena();
  const friends = useFriends();
  const befriend = useBefriend();
  const unfriend = useUnfriend();
  const unblock = useUnblock();
  const [text, setText] = useState('');
  const [q] = useSettled(text);
  const [challenge, setChallenge] = useState<ArenaCard | null>(null);
  const hits = useSearchPlayers(q);
  const [pulling, pull] = usePull(() => friends.refetch());
  const f = friends.data;
  const failed = befriend.error ?? unfriend.error ?? unblock.error;
  return (
    <ArenaPage tab="friends" refreshing={pulling} onRefresh={pull}>
      <StreamNotice />
      <ArtBanner art={ART.friends} title="Friends" sub="Find players, add them, then challenge them, write to them or watch them play." />

      <Pressable onPress={() => router.push('/arena/rooms')} accessibilityRole="button" accessibilityLabel="Play a friend: a room and its code" style={({ pressed }) => ({ marginTop: 12, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: pressed ? c.surface2 : c.surface })}>
        <Swords size={18} strokeWidth={1.75} color={c.brand} />
        <View style={{ flex: 1 }}>
          <AText size={15} weight="semiBold">
            Play a friend
          </AText>
          <AText soft size={13}>
            A room and its code
          </AText>
        </View>
        <ChevronRight size={18} strokeWidth={1.75} color={c.soft} />
      </Pressable>

      <SearchField value={text} onChange={setText} placeholder="Search players to add" label="Search players" style={{ marginTop: 20 }} />
      {q.length >= 2 && (
        <View style={{ marginTop: 12 }}>
          {hits.isPending ? (
            <Muted>Searching…</Muted>
          ) : hits.isError && !hits.data ? (
            <Note>{describeError(hits.error)}</Note>
          ) : (hits.data ?? []).length === 0 ? (
            <AText soft size={13} style={{ paddingVertical: 12 }}>
              Nobody by that name has opened the Arena.
            </AText>
          ) : (
            <Lines>
              {hits.data!.map((h) => (
                <PersonRow key={h.player.id} player={h.player} online={h.online} sub={ratings(h.ratings)} mono>
                  {h.relation === 'none' && <RowBtn icon={UserPlus} label="Add" accessibilityLabel={`Add ${h.player.name} as a friend`} onPress={() => befriend.mutate(h.player.id)} />}
                  {h.relation === 'incoming' && <RowBtn icon={Check} label="Accept" accessibilityLabel={`Accept ${h.player.name}'s request`} onPress={() => befriend.mutate(h.player.id)} />}
                  {h.relation === 'requested' && (
                    <AText soft size={12}>
                      Requested
                    </AText>
                  )}
                  {h.relation === 'friends' && (
                    <AText size={12} color={c.green}>
                      Friends
                    </AText>
                  )}
                </PersonRow>
              ))}
            </Lines>
          )}
        </View>
      )}
      {!!failed && <Note>{describeError(failed)}</Note>}

      {friends.isPending ? (
        <Muted>Loading…</Muted>
      ) : friends.isError && !f ? (
        <Note style={{ marginTop: 16 }}>{describeError(friends.error)}</Note>
      ) : (
        f && (
          <>
            {f.incoming.length > 0 && (
              <Section title="Requests">
                <Lines>
                  {f.incoming.map((p) => (
                    <PersonRow key={p.id} player={p}>
                      <RowBtn solid label="Accept" accessibilityLabel={`Accept ${p.name}'s request`} onPress={() => befriend.mutate(p.id)} />
                      <SquareBtn icon={X} label={`Decline ${p.name}`} onPress={() => unfriend.mutate(p.id)} />
                    </PersonRow>
                  ))}
                </Lines>
              </Section>
            )}
            <Section title="All friends">
              {f.friends.length === 0 ? (
                <Nothing>No friends yet. Search for players above, or add someone from the leaderboard.</Nothing>
              ) : (
                <Lines>
                  {f.friends.map((fr) => (
                    <PersonRow key={fr.player.id} player={fr.player} online={fr.online} sub={ratings(fr.ratings)}>
                      {fr.playing ? (
                        <RowBtn icon={Eye} label="Watch" accessibilityLabel={`Watch ${fr.player.name} play`} onPress={() => router.push({ pathname: '/arena/watch/[id]', params: { id: fr.playing! } })} />
                      ) : (
                        <RowBtn icon={Swords} label="Challenge" accessibilityLabel={`Challenge ${fr.player.name}`} onPress={() => setChallenge(fr.player)} />
                      )}
                      <SquareBtn icon={MessageSquare} label={`Message ${fr.player.name}`} onPress={() => router.push({ pathname: '/arena/chat/[channel]', params: { channel: `dm-${fr.player.id}` } })} />
                    </PersonRow>
                  ))}
                </Lines>
              )}
            </Section>
            {f.outgoing.length > 0 && (
              <Section title="Sent">
                <Lines>
                  {f.outgoing.map((p) => (
                    <PersonRow key={p.id} player={p} sub="Waiting for them">
                      <RowBtn label="Cancel" accessibilityLabel={`Cancel the request to ${p.name}`} onPress={() => unfriend.mutate(p.id)} />
                    </PersonRow>
                  ))}
                </Lines>
              </Section>
            )}
            {f.blocked.length > 0 && (
              <Section title="Blocked">
                <Lines>
                  {f.blocked.map((p) => (
                    <PersonRow key={p.id} player={p}>
                      <RowBtn label="Unblock" accessibilityLabel={`Unblock ${p.name}`} onPress={() => unblock.mutate(p.id)} />
                    </PersonRow>
                  ))}
                </Lines>
              </Section>
            )}
          </>
        )
      )}
      {challenge && <Challenge to={challenge} onClose={() => setChallenge(null)} />}
    </ArenaPage>
  );
}
