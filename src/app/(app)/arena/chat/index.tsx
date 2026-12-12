import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { ArenaAvatar, ArenaPage, AText, Label, Muted, NameLine, Serif, SerifTitle } from '@/components/arena/parts';
import { useArena } from '@/components/arena/theme';
import { useChats, type ArenaChatEntry } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';

// The Chat tab (the API's spec 32.7; the web's screens/arena/Chat, its list
// column): the global chat, and one chat per friend with its last message and
// how many are unread. The web shows the list and a chat side by side on a
// wide screen; here a chat is pushed over the list (chat/[channel]).

export default function ArenaChats() {
  const { c } = useArena();
  const chats = useChats();
  const [pulling, setPulling] = useState(false);
  const list = chats.data ?? [];
  const global = list.find((e) => e.channel === 'global');
  const friends = list.filter((e) => e.channel !== 'global');
  const pull = () => {
    setPulling(true);
    chats
      .refetch()
      .catch(() => {})
      .then(() => setPulling(false));
  };
  return (
    <ArenaPage tab="chat" scroll={false}>
      <FlatList
        data={chats.data ? friends : []}
        keyExtractor={(e) => e.channel}
        renderItem={({ item }) => <Entry e={item} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={c.soft} colors={[c.brandFill]} progressBackgroundColor={c.surface} />}
        ListHeaderComponent={
          <>
            <SerifTitle>Chat</SerifTitle>
            {chats.isPending ? (
              <Muted>Loading…</Muted>
            ) : chats.isError && !chats.data ? (
              <View style={{ paddingVertical: 36 }} accessibilityRole="alert">
                <AText color={c.red} center>
                  {describeError(chats.error)}
                </AText>
              </View>
            ) : (
              <>
                {global && <Entry e={global} />}
                <Label style={{ paddingHorizontal: 8, paddingTop: 16, paddingBottom: 4 }}>Friends</Label>
              </>
            )}
          </>
        }
        ListEmptyComponent={
          chats.data ? (
            <View style={{ paddingHorizontal: 8, paddingVertical: 8 }}>
              <AText size={13} soft>
                No friends yet. A direct chat only opens between friends.
              </AText>
              <Pressable onPress={() => router.replace('/arena/friends')} accessibilityRole="link" accessibilityLabel="Find some friends" style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
                {({ pressed }) => (
                  <AText size={13} weight="bold" color={c.brand} style={{ opacity: pressed ? 0.6 : 1 }}>
                    Find some
                  </AText>
                )}
              </Pressable>
            </View>
          ) : null
        }
      />
    </ArenaPage>
  );
}

/** A chat in the list: who it is with (a green dot: online now), its last message, and how many are unread. */
function Entry({ e }: { e: ArenaChatEntry }) {
  const { c } = useArena();
  const name = e.player ? e.player.name : 'Global';
  const last = e.last ? (e.last.mine ? `You: ${e.last.body}` : e.last.body || 'News') : 'No messages yet';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/arena/chat/[channel]', params: { channel: e.channel } })}
      accessibilityRole="button"
      accessibilityLabel={[e.player ? `Chat with ${name}${e.player.teacher ? ', teacher' : ''}` : 'Global chat', e.player && e.online && 'online', e.unread > 0 && `${e.unread} unread`, last].filter(Boolean).join(', ')}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 6, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
      {e.player ? (
        <View>
          <ArenaAvatar player={e.player} size={36} />
          {e.online && <View style={{ position: 'absolute', right: -3, bottom: -3, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.canvas, backgroundColor: c.green }} />}
        </View>
      ) : (
        <View style={{ width: 36, height: 36, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface2 }}>
          <Serif size={16}>#</Serif>
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        {e.player ? (
          <NameLine player={e.player} small />
        ) : (
          <AText weight="semiBold" numberOfLines={1}>
            Global
          </AText>
        )}
        <AText size={12} soft numberOfLines={1}>
          {last}
        </AText>
      </View>
      {e.unread > 0 && (
        <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c.brandFill }}>
          <AText size={11} weight="bold" color={c.white} style={{ lineHeight: 14 }}>
            {e.unread}
          </AText>
        </View>
      )}
    </Pressable>
  );
}
