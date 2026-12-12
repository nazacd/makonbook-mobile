import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatPane } from '@/components/arena/ChatPane';
import { ArenaAvatar, ArenaPage, TeacherBadge } from '@/components/arena/parts';
import { useChats } from '@/lib/api/arena';

// One chat (the web's screens/arena/Chat with a channel): the global chat
// ("global") or the one with a friend ("dm-<their id>"), pushed over the list.
// The bar names it; a friend's picture there leads to their page.

export default function ArenaChat() {
  const { channel = 'global' } = useLocalSearchParams<{ channel: string }>();
  const insets = useSafeAreaInsets();
  const current = (useChats().data ?? []).find((e) => e.channel === channel);
  const friend = current?.player ?? null;
  return (
    <ArenaPage
      title={friend ? friend.name : channel === 'global' ? 'Global chat' : 'Chat'}
      scroll={false}
      right={
        friend && (
          <>
            {friend.teacher && <TeacherBadge />}
            <Pressable onPress={() => router.push({ pathname: '/arena/players/[id]', params: { id: String(friend.id) } })} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${friend.name}, see their page`} style={{ padding: 4, marginLeft: 6 }}>
              <ArenaAvatar player={friend} size={32} />
            </Pressable>
          </>
        )
      }>
      {/* The pane fills what it is given; the room under the message box (the home indicator, the gesture bar) is the screen's to leave. */}
      <View style={{ flex: 1, paddingBottom: insets.bottom }}>
        <ChatPane key={channel} channel={channel} />
      </View>
    </ArenaPage>
  );
}
