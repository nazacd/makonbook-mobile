import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { arenaKey, chatsKey, cupsKey, friendsKey, matchKey, mergeMessage, messagesKey, queueKey, roomsKey, useCloseRoom, useJoinRoom, type ArenaCupEvent, type ArenaMatch, type ArenaMessage, type ArenaRoom, type QueueStatus } from '@/lib/api/arena';
import { noteCupMatch, noteServerTime, openArenaStream, type StreamState } from '@/lib/arena/stream';
import { usePerson } from '@/lib/practice/hooks';

import { ArBtn, ArenaAvatar, AText, settingsText } from './parts';
import { useArena } from './theme';

// The Arena's live side, owned once by its layout (the web's ArenaShell):
// the stream for as long as the Arena is open and the app is in front, and
// the challenges that arrive over it.

/** True while the app is in front (or only covered for a moment: Control Centre, a system sheet). */
function useInFront(): boolean {
  const [front, setFront] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setFront(s !== 'background'));
    return () => sub.remove();
  }, []);
  return front;
}

/**
 * Opens the stream: each match event goes into that match's query, each
 * queue event into the queue's, a chat message into its chat; a search that
 * found a match, a room someone joined or a cup's match that began goes to
 * the duel; a challenge is handed to `setChallenges`.
 *
 * **Closed while the app is in the background**: the server then knows the
 * player is away, and sends what happens as push notifications instead (the
 * API's spec 39: a challenge, a direct message, a cup's match). Coming back
 * opens it again, and its `hello` brings the state as it is.
 */
export function useArenaStream(setChallenges: (f: (l: ArenaRoom[]) => ArenaRoom[]) => void): StreamState {
  const queryClient = useQueryClient();
  const person = usePerson();
  const pathname = usePathname();
  const front = useInFront();
  const [state, setState] = useState<StreamState>('connecting');
  // A spectator's stream carries the match being watched.
  const watch = /^\/arena\/watch\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const where = useRef(pathname);
  useEffect(() => {
    where.current = pathname;
  }, [pathname]);
  useEffect(() => {
    if (person === 'nobody' || !front) return;
    const toDuel = (id: string) => {
      const at = where.current;
      if (at === `/arena/duel/${id}`) return;
      // From the search, or from a duel that ended (a cup's next match), the duel takes the screen's place.
      if (at === '/arena/search' || at.startsWith('/arena/duel/') || at.startsWith('/arena/result/')) router.replace({ pathname: '/arena/duel/[id]', params: { id } });
      else router.push({ pathname: '/arena/duel/[id]', params: { id } });
    };
    return openArenaStream(
      watch,
      ({ kind, data }) => {
        if (kind === 'hello') {
          noteServerTime((data as { server_time?: string }).server_time);
          // What was missed while the stream was closed.
          void queryClient.invalidateQueries({ queryKey: arenaKey(person) });
        } else if (kind === 'match') {
          const m = data as ArenaMatch;
          noteServerTime(m.server_time);
          queryClient.setQueryData(matchKey(person, m.id), m);
          if (m.status !== 'playing') void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
        } else if (kind === 'queue') {
          const st = data as QueueStatus;
          queryClient.setQueryData(queueKey(person), st.match_id ? { ...st, searching: false } : st);
          if (st.match_id && (where.current === '/arena/search' || where.current === '/arena')) toDuel(st.match_id);
        } else if (kind === 'chat') {
          const m = data as ArenaMessage;
          queryClient.setQueryData<ArenaMessage[]>(messagesKey(person, m.channel), (list) => mergeMessage(list, m));
          void queryClient.invalidateQueries({ queryKey: chatsKey(person) });
        } else if (kind === 'friends') {
          void queryClient.invalidateQueries({ queryKey: friendsKey(person) });
          void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'player'] });
          void queryClient.invalidateQueries({ queryKey: chatsKey(person) });
        } else if (kind === 'challenge') {
          const c = data as { room?: ArenaRoom; room_id?: string; closed?: boolean };
          void queryClient.invalidateQueries({ queryKey: roomsKey(person) });
          if (c.room) setChallenges((l) => [...l.filter((r) => r.id !== c.room!.id), c.room!]);
          else if (c.closed) setChallenges((l) => l.filter((r) => r.id !== c.room_id));
        } else if (kind === 'room') {
          const r = data as { room_id: string; match_id?: string };
          void queryClient.invalidateQueries({ queryKey: roomsKey(person) });
          if (r.match_id) toDuel(r.match_id);
        } else if (kind === 'cup') {
          // A cup the reader plays in moved on; with a match, theirs has started.
          const c = data as ArenaCupEvent;
          void queryClient.invalidateQueries({ queryKey: cupsKey(person) });
          void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
          if (c.match_id) {
            noteCupMatch(c.match_id, c.cup_id);
            toDuel(c.match_id);
          }
        }
      },
      setState,
    );
  }, [person, watch, front, queryClient, setChallenges]);
  return state;
}

/** A challenge to the reader, over whatever Arena screen is open, until they answer it or it is withdrawn. Not over a duel being played: it waits in Rooms. */
export function ChallengeToasts({ list, onDone }: { list: ArenaRoom[]; onDone: (id: string) => void }) {
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  const join = useJoinRoom();
  const close = useCloseRoom();
  const pathname = usePathname();
  if (list.length === 0 || pathname.startsWith('/arena/duel/')) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, gap: 8 }} accessibilityLiveRegion="assertive">
      {list.map((r) => {
        const who = r.host?.name ?? 'Someone';
        return (
          <Animated.View key={r.id} entering={FadeIn} exiting={FadeOut} accessibilityRole="alert" style={{ borderRadius: 8, borderWidth: 1, borderColor: c.brand, backgroundColor: c.surface, padding: 12, gap: 10, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <ArenaAvatar player={r.host} size={36} />
              <View style={{ flex: 1 }}>
                <AText weight="semiBold" numberOfLines={1}>
                  {who} challenges you
                </AText>
                <AText soft size={12}>
                  {settingsText(r)}
                </AText>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <ArBtn
                small
                solid
                label="Accept"
                accessibilityLabel={`Accept ${who}'s challenge`}
                busy={join.isPending}
                style={{ flex: 1 }}
                onPress={() =>
                  join.mutate(r.code, {
                    onSuccess: (m) => {
                      onDone(r.id);
                      router.push({ pathname: '/arena/duel/[id]', params: { id: m.id } });
                    },
                    onError: () => onDone(r.id),
                  })
                }
              />
              <ArBtn
                small
                label="Decline"
                accessibilityLabel={`Decline ${who}'s challenge`}
                style={{ flex: 1 }}
                onPress={() => {
                  close.mutate(r.id);
                  onDone(r.id);
                }}
              />
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}
