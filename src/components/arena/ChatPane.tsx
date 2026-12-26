import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { PenLine, Send } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import { arenaKey, chatsKey, markRead, messagesKey, olderMessages, useArenaMe, useBlock, useDeleteMessage, useMessages, useReport, useSend, type ArenaMessage } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { aiAnswer, rulesAccepted } from '@/lib/api/consent';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { useNow } from '@/lib/clock';
import { notify } from '@/lib/confirm';
import { usePerson } from '@/lib/practice/hooks';

import { AboveKeys } from './chat/AboveKeys';
import { BeforeWriting } from './chat/BeforeWriting';
import { Line } from './chat/Line';
import { MessageSheet } from './chat/MessageSheet';
import { untilText } from './chat/words';
import { ArBtn, ART, AText, Muted } from './parts';
import { ArField } from './sheet';
import { useArena } from './theme';

// A chat (the API's spec 32.7; the web's ChatPane in screens/arena/Chat.tsx):
// the global chat, one with a friend, or a match's. Messages are checked
// before others read them (spec 33): the writer's own shows "Checking" until
// it passes, and one taken down stays with its writer alone, saying why.
//
// New messages come over the Arena's stream into this chat's query (the
// Arena's layout does that); the pane only reads it.

/**
 * A chat's messages and its message box, filling the space it is given: the
 * messages, newest at the bottom, then the box, which stays above the
 * keyboard as a screen's body and inside a sheet alike (chat/AboveKeys).
 * Whatever holds it gives it a height (a `flex: 1` place, or a sheet with a
 * height of its own) and whatever room the bottom of the screen needs: the
 * pane adds none. `note` is a line shown above the messages.
 */
export function ChatPane({ channel, note }: { channel: string; note?: string }) {
  const { c } = useArena();
  const messages = useMessages(channel);
  const queryClient = useQueryClient();
  const person = usePerson();
  const send = useSend(channel);
  const del = useDeleteMessage(channel);
  const report = useReport();
  const block = useBlock();
  const me = useArenaMe();
  const now = useNow();
  const mutedUntil = me.data?.muted_until && Date.parse(me.data.muted_until) > now ? me.data.muted_until : null;
  const [text, setText] = useState('');
  const [older, setOlder] = useState<'idle' | 'loading' | 'done'>('idle');
  const [options, setOptions] = useState<ArenaMessage | null>(null);
  const [reported, setReported] = useState<number[]>([]);
  const scroller = useRef<FlatList<ArenaMessage>>(null);
  const list = messages.data ?? [];
  // The list is turned over (newest first, drawn from the bottom up): it opens at the newest message, and earlier ones join at its far end without moving what is on screen.
  const newestFirst = [...list].reverse();
  const lastId = list.length ? list[list.length - 1]!.id : 0;
  // A match's chat has no "read".
  const match = channel.startsWith('match-');

  useEffect(() => {
    if (lastId && !match)
      void markRead(channel, lastId)
        .then(() => queryClient.invalidateQueries({ queryKey: chatsKey(person) }))
        .catch(() => {});
  }, [channel, match, lastId, queryClient, person]);

  const moreToLoad = list.length >= 50 && older !== 'done';
  const loadOlder = async () => {
    if (!list.length || older !== 'idle') return;
    setOlder('loading');
    const earlier = await olderMessages(channel, list[0]!.id).catch(() => null);
    // It didn't come: "Earlier messages" stays, to ask again.
    if (!earlier) return setOlder('idle');
    queryClient.setQueryData<ArenaMessage[]>(messagesKey(person, channel), (cur) => [...earlier, ...(cur ?? [])]);
    setOlder(earlier.length < 50 ? 'done' : 'idle');
  };

  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate(body, {
      onSuccess: () => {
        setText('');
        scroller.current?.scrollToOffset({ offset: 0, animated: true });
      },
      onError: (e) => {
        if (e instanceof ApiError && e.code === 'muted') void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'me'] });
      },
    });
  };
  const sendError =
    send.error instanceof ApiError && send.error.code === 'slow_down'
      ? 'Slow down a little.'
      : send.error instanceof ApiError && send.error.code === 'muted'
        ? null
        : send.isError
          ? describeError(send.error)
          : null;

  // The rules and the question about the AI come before the first message, once.
  const profile = useMe().data;
  const ai = aiAnswer(profile);
  const ask = !rulesAccepted(profile) || ai === null;
  const [before, setBefore] = useState<'write' | 'read' | null>(null);
  const rulesLink = (
    <Pressable onPress={() => setBefore('read')} hitSlop={{ top: 6, bottom: 6 }} accessibilityRole="button" accessibilityLabel="Chat rules" style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <AText size={12} weight="semiBold" soft>
        Chat rules
      </AText>
    </Pressable>
  );

  const failed = (what: string) => (e: unknown) => notify({ title: what, message: describeError(e) });
  const canSend = !!text.trim() && !send.isPending;
  const noteLine = !!note && (
    <View style={{ borderRadius: 6, backgroundColor: c.surface2, paddingHorizontal: 12, paddingVertical: 8 }}>
      <AText size={12} soft>
        {note}
      </AText>
    </View>
  );

  return (
    <AboveKeys off={!!options || !!before}>
      {messages.isPending || messages.isError || list.length === 0 ? (
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ flexGrow: 1, padding: 12 }}>
          {noteLine}
          {messages.isPending ? (
            <Muted>Loading…</Muted>
          ) : messages.isError ? (
            <View style={{ paddingVertical: 24 }} accessibilityRole="alert">
              <AText size={13} color={c.red} center>
                {describeError(messages.error)}
              </AText>
            </View>
          ) : (
            <View style={{ alignItems: 'center', paddingVertical: 32 }}>
              <Image source={ART.chat} style={{ width: 214, height: 120, borderRadius: 10 }} contentFit="cover" aria-hidden />
              <AText size={13} soft center style={{ marginTop: 12 }}>
                No messages yet. Say something.
              </AText>
            </View>
          )}
        </ScrollView>
      ) : (
        <FlatList
          ref={scroller}
          style={{ flex: 1 }}
          inverted
          data={newestFirst}
          extraData={reported}
          keyExtractor={(m) => String(m.id)}
          renderItem={({ item }) => <Line m={item} links={!match} reported={reported.includes(item.id)} onOptions={setOptions} />}
          contentContainerStyle={{ padding: 12, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (moreToLoad) void loadOlder();
          }}
          // Turned over, the list's foot is what the reader sees at the very top: the note, and the way to earlier messages.
          ListFooterComponent={
            noteLine || moreToLoad ? (
              <View style={{ gap: 12 }}>
                {noteLine}
                {moreToLoad && (
                  <Pressable onPress={() => void loadOlder()} disabled={older === 'loading'} accessibilityRole="button" accessibilityLabel={older === 'loading' ? 'Loading earlier messages' : 'Earlier messages'} accessibilityState={{ busy: older === 'loading' }} style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 }}>
                    <AText size={12} weight="semiBold" soft>
                      {older === 'loading' ? 'Loading…' : 'Earlier messages'}
                    </AText>
                  </Pressable>
                )}
              </View>
            ) : null
          }
        />
      )}

      {!messages.isError && mutedUntil && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingHorizontal: 12, paddingVertical: 12 }} accessible accessibilityLiveRegion="polite">
          <AText size={13} soft style={{ lineHeight: 18 }}>
            Several of your messages were taken down today, so you can write again at{' '}
            <AText size={13} weight="semiBold" style={{ lineHeight: 18 }}>
              {untilText(mutedUntil, now)}
            </AText>
            . You can still read along.
          </AText>
        </View>
      )}
      {!messages.isError && !mutedUntil && ai === false && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingHorizontal: 12, paddingVertical: 12, gap: 8 }}>
          <AText size={13} soft style={{ lineHeight: 18 }}>
            Messages are checked by an AI before others read them, and you chose not to send yours. So writing is off. You can read along.
          </AText>
          <ArBtn small label="Change my answer" onPress={() => setBefore('write')} style={{ alignSelf: 'flex-start' }} />
          {rulesLink}
        </View>
      )}
      {!messages.isError && !mutedUntil && ai !== false && ask && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, padding: 12 }}>
          <ArBtn label="Write a message" icon={PenLine} onPress={() => setBefore('write')} accessibilityLabel="Write a message. First the chat rules" />
          {rulesLink}
        </View>
      )}
      {!messages.isError && !mutedUntil && ai !== false && !ask && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, padding: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            {/* The keyboard's return adds a line; the button sends. */}
            <ArField value={text} onChangeText={(t) => setText(t.slice(0, 500))} maxLength={500} multiline placeholder="Write a message" accessibilityLabel="Message" style={{ flex: 1, maxHeight: 112 }} />
            <Pressable onPress={submit} disabled={!canSend} accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSend, busy: send.isPending }} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: canSend ? c.ink : c.surface2, opacity: pressed ? 0.85 : 1 })}>
              <Send size={17} strokeWidth={1.75} color={canSend ? c.canvas : c.soft} />
            </Pressable>
          </View>
          {!!sendError && (
            <AText size={12} color={c.red} style={{ marginTop: 4 }}>
              {sendError}
            </AText>
          )}
          {rulesLink}
        </View>
      )}

      {before && <BeforeWriting read={before === 'read'} onClose={() => setBefore(null)} />}
      {options && (
        <MessageSheet
          m={options}
          channel={channel}
          onClose={() => setOptions(null)}
          onDelete={() => del.mutate(options.id, { onError: failed('The message wasn’t deleted') })}
          onReport={() => report.mutate({ kind: 'message', target: String(options.id), reason: 'rude' }, { onSuccess: () => setReported((ids) => [...ids, options.id]), onError: failed('The report wasn’t sent') })}
          onBlock={() => {
            const who = options.player;
            if (who) block.mutate(who.id, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'messages'] }), onError: failed(`${who.name} wasn’t blocked`) });
          }}
        />
      )}
    </AboveKeys>
  );
}
