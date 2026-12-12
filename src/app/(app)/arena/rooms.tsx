import { router } from 'expo-router';
import { Copy, Share2, Swords } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { Challenge } from '@/components/arena/Challenge';
import { ART, ArBtn, ArCard, ArenaAvatar, ArenaPage, ArSwitch, ArtBanner, AText, Label, Mono, Muted, NameLine, settingsText, StreamNotice } from '@/components/arena/parts';
import { MatchSetup } from '@/components/arena/Setup';
import { ArField } from '@/components/arena/sheet';
import { canCopy, copyText } from '@/components/arena/social/clipboard';
import { Lines, Note, Nothing, PersonRow, RowBtn, Section, usePull } from '@/components/arena/social/parts';
import { arenaFonts, useArena } from '@/components/arena/theme';
import { useArenaMe, useCloseRoom, useFriends, useJoinRoom, useOpenRoom, useRooms, type ArenaCard, type ArenaRoom } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';

// Play a friend (the API's spec 32.6; the web's screens/arena/Rooms): open a
// room and share its code, join one by code or from the open rooms, challenge
// a friend, answer a challenge. When somebody takes the reader's room, the
// Arena's layout hears it on the stream and goes to the duel.

export default function ArenaRooms() {
  const { c } = useArena();
  const rooms = useRooms();
  const friends = useFriends();
  const join = useJoinRoom();
  const close = useCloseRoom();
  const me = useArenaMe();
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [challenge, setChallenge] = useState<ArenaCard | null>(null);
  const [pulling, pull] = usePull(() => Promise.all([rooms.refetch(), friends.refetch()]));
  const toDuel = (id: string) => router.push({ pathname: '/arena/duel/[id]', params: { id } });
  const doJoin = (roomCode: string) =>
    join.mutate(roomCode.trim().toUpperCase(), {
      onSuccess: (m) => toDuel(m.id),
      onError: (e) => {
        // Already in a match: back to it.
        if (e instanceof ApiError && e.code === 'in_match') void me.refetch().then((r) => r.data?.playing && toDuel(r.data.playing));
      },
    });
  const r = rooms.data;
  const joinError = join.isError && !(join.error instanceof ApiError && join.error.code === 'in_match') ? (join.error instanceof ApiError && join.error.code === 'no_room' ? 'No room with that code. It may have closed.' : describeError(join.error)) : null;
  return (
    <ArenaPage title="Play a friend" refreshing={pulling} onRefresh={pull}>
      <StreamNotice />
      <ArtBanner art={ART.rooms} title="Play a friend" sub="Open a room and share its code, or join one. Friendly matches don’t change ratings." />

      <ArBtn solid label="Create room" onPress={() => setCreating(true)} style={{ marginTop: 24 }} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <ArField
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase().slice(0, 6))}
          placeholder="CODE"
          accessibilityLabel="Room code"
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="go"
          onSubmitEditing={() => code.trim() && !join.isPending && doJoin(code)}
          maxFontSizeMultiplier={1}
          style={{ flex: 1, height: 48, borderRadius: 8, backgroundColor: 'transparent', textAlign: 'center', fontFamily: arenaFonts.mono, fontSize: 16, letterSpacing: 3 }}
        />
        <ArBtn label="Join" accessibilityLabel="Join the room with this code" disabled={!code.trim()} busy={join.isPending} onPress={() => doJoin(code)} />
      </View>
      {!!joinError && <Note>{joinError}</Note>}

      {r?.mine && <MyRoom room={r.mine} closing={close.isPending} onClose={() => close.mutate(r.mine!.id)} />}
      {close.isError && <Note>{describeError(close.error)}</Note>}

      {r && r.invites.length > 0 && (
        <Section title="Challenges to you">
          <View style={{ gap: 8 }}>
            {r.invites.map((inv) => {
              const who = inv.host?.name ?? 'Someone';
              return (
                <View key={inv.id} style={{ borderRadius: 8, borderWidth: 1, borderColor: c.brand, backgroundColor: c.brandPale, padding: 12, gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <ArenaAvatar player={inv.host} size={36} />
                    <View style={{ flex: 1 }}>
                      <NameLine player={inv.host} small />
                      <AText soft size={12}>
                        {settingsText(inv)}
                      </AText>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <RowBtn solid label="Accept" accessibilityLabel={`Accept ${who}'s challenge`} disabled={join.isPending} onPress={() => doJoin(inv.code)} style={{ flex: 1 }} />
                    <RowBtn label="Decline" accessibilityLabel={`Decline ${who}'s challenge`} onPress={() => close.mutate(inv.id)} style={{ flex: 1 }} />
                  </View>
                </View>
              );
            })}
          </View>
        </Section>
      )}

      <Section title="Friends">
        {friends.isPending ? (
          <Muted>Loading…</Muted>
        ) : friends.isError && !friends.data ? (
          <Note>{describeError(friends.error)}</Note>
        ) : (friends.data?.friends ?? []).length === 0 ? (
          <Nothing>No friends yet. Add some to challenge them here.</Nothing>
        ) : (
          <Lines>
            {friends.data!.friends.map((f) => (
              <PersonRow key={f.player.id} player={f.player} online={f.online}>
                <RowBtn icon={Swords} label={f.playing ? 'Playing' : 'Challenge'} accessibilityLabel={f.playing ? `${f.player.name} is playing` : `Challenge ${f.player.name}`} disabled={!!f.playing} onPress={() => setChallenge(f.player)} />
              </PersonRow>
            ))}
          </Lines>
        )}
      </Section>

      <Section title="Open rooms">
        {rooms.isPending ? (
          <Muted>Loading…</Muted>
        ) : rooms.isError && !r ? (
          <Note>{describeError(rooms.error)}</Note>
        ) : (r?.open ?? []).length === 0 ? (
          <Nothing>No open rooms right now.</Nothing>
        ) : (
          <Lines>
            {r!.open.map((o) => (
              <PersonRow key={o.id} player={o.host} sub={settingsText(o)}>
                <RowBtn label="Join" accessibilityLabel={`Join ${o.host?.name ?? 'this'} room`} disabled={join.isPending} onPress={() => doJoin(o.code)} />
              </PersonRow>
            ))}
          </Lines>
        )}
      </Section>
      {creating && <CreateRoom onClose={() => setCreating(false)} />}
      {challenge && <Challenge to={challenge} onClose={() => setChallenge(null)} />}
    </ArenaPage>
  );
}

/** The reader's own room (or the challenge they sent): its code to pass on, and the way to close it. */
function MyRoom({ room, closing, onClose }: { room: ArenaRoom; closing: boolean; onClose: () => void }) {
  const { c } = useArena();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = () => void copyText(room.code).then((ok) => ok && setCopied(true));
  const share = () => void Share.share({ message: `Play me in the SATMAKON Arena. Room code: ${room.code}` }).catch(() => {});
  return (
    <ArCard style={{ marginTop: 24 }}>
      <Label>{room.invited ? 'Your challenge' : 'Your room'}</Label>
      <View accessible accessibilityLabel={`Room code ${room.code.split('').join(' ')}`} style={{ marginTop: 6 }}>
        <Mono size={32} bold style={{ letterSpacing: 6 }}>
          {room.code}
        </Mono>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {canCopy() && <RowBtn icon={Copy} label={copied ? 'Copied' : 'Copy'} accessibilityLabel={copied ? 'Code copied' : 'Copy the code'} onPress={copy} style={{ flex: 1 }} />}
        <RowBtn icon={Share2} label="Share" accessibilityLabel="Share the code" onPress={share} style={{ flex: 1 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 12 }} accessibilityLiveRegion="polite">
        {/* The web's dot breathes; here it is still (nothing animates without end). */}
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.green }} />
        {room.invited ? (
          <>
            <AText soft size={13}>
              Waiting for
            </AText>
            <NameLine player={room.invited} size={13} small />
            <AText soft size={13}>
              to accept
            </AText>
          </>
        ) : (
          <AText soft size={13}>
            Waiting for someone to join
          </AText>
        )}
      </View>
      <AText soft size={13} style={{ marginTop: 4 }}>
        {settingsText(room)}
      </AText>
      <Pressable onPress={onClose} disabled={closing} hitSlop={{ top: 4, bottom: 4, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel={room.invited ? 'Cancel the challenge' : 'Close the room'} accessibilityState={{ disabled: closing }} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 4 }}>
        {({ pressed }) => (
          <AText size={13} weight="semiBold" color={pressed ? c.red : c.soft}>
            {room.invited ? 'Cancel the challenge' : 'Close the room'}
          </AText>
        )}
      </Pressable>
    </ArCard>
  );
}

function CreateRoom({ onClose }: { onClose: () => void }) {
  const open = useOpenRoom();
  const [listed, setListed] = useState(false);
  return (
    <MatchSetup title="Create a room" action="Create" busy={open.isPending} error={open.isError ? describeError(open.error) : null} onClose={onClose} onStart={(input) => open.mutate({ ...input, open: listed }, { onSuccess: onClose })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12 }}>
        <AText soft size={13} style={{ flex: 1 }}>
          {listed ? 'Listed: anyone can join' : 'Private: joined with the code'}
        </AText>
        <ArSwitch on={listed} onChange={setListed} label="List among open rooms">
          <AText weight="semiBold">Open</AText>
        </ArSwitch>
      </View>
    </MatchSetup>
  );
}
