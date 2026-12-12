import { router } from 'expo-router';
import { MoreHorizontal } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { selection } from '@/design/haptics';
import type { ArenaMessage } from '@/lib/api/arena';
import { hrefForLink } from '@/lib/push/route';

import { ArCard, ArenaAvatar, AText, Label, NameLine } from '../parts';
import { useArena } from '../theme';
import { REMOVED_FOR, timeText } from './words';

/**
 * One message: who wrote it (the name and the picture lead to their page),
 * when, how its check stands, and what it says. Its actions (edit or delete
 * one's own; report or block someone else's) open by a long press anywhere on
 * it, by the small button in its corner, or by the screen reader's action.
 *
 * `links` is off in a match's chat: that chat is a sheet over a duel being
 * played, and a player's page would open under it.
 */
export function Line({ m, links, reported, onOptions }: { m: ArenaMessage; links: boolean; reported: boolean; onOptions: (m: ArenaMessage) => void }) {
  const { c } = useArena();
  if (!m.player) return <SystemCard m={m} links={links} />;
  const who = m.player;
  const time = timeText(m.created_at);
  const toPlayer = () => router.push({ pathname: '/arena/players/[id]', params: { id: String(who.id) } });
  // A long press that took: the phone says so, as it does for its own menus.
  const held = () => {
    selection();
    onOptions(m);
  };
  const removedNote = !m.removed
    ? null
    : m.removed === 'self_harm'
      ? 'Held for a person at SAT MAKON to read. If something is wrong, please talk to a teacher or someone you trust.'
      : `Taken down for ${REMOVED_FOR[m.removed] ?? 'breaking the chat rules'}. Only you can see it.`;
  const said = [`${who.name}${who.teacher ? ', teacher' : ''}, ${time}`, m.edited_at && 'edited', m.pending && 'being checked', reported && 'reported, thank you'].filter(Boolean).join(', ');
  return (
    <Pressable accessible={false} onLongPress={held} delayLongPress={300} style={{ flexDirection: 'row', minHeight: 44 }}>
      <Pressable onPress={toPlayer} onLongPress={held} delayLongPress={300} disabled={!links} hitSlop={{ left: 8, top: 4 }} accessibilityRole="button" accessibilityLabel={`${who.name}, see their page`} accessibilityElementsHidden={!links} importantForAccessibility={links ? 'yes' : 'no-hide-descendants'} style={{ paddingRight: 10, paddingBottom: 16 }}>
        <ArenaAvatar player={who} size={28} />
      </Pressable>
      <View
        accessible
        accessibilityLabel={`${said}. ${m.body}${removedNote ? `. ${removedNote}` : ''}`}
        accessibilityActions={[{ name: 'options', label: 'Message options' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'options') onOptions(m);
        }}
        style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, minHeight: 18, paddingRight: 30 }}>
          <Pressable onPress={toPlayer} onLongPress={held} delayLongPress={300} disabled={!links} hitSlop={{ top: 6, bottom: 6 }} style={{ flexShrink: 1 }}>
            <NameLine player={who} size={12} small color={c.soft} />
          </Pressable>
          <AText size={12} soft>
            {time}
          </AText>
          {!!m.edited_at && (
            <AText size={12} soft>
              (edited)
            </AText>
          )}
          {m.pending && (
            <AText size={12} soft>
              Checking
            </AText>
          )}
          {reported && (
            <AText size={12} color={c.green}>
              Reported, thank you
            </AText>
          )}
        </View>
        {m.removed ? (
          <View style={{ marginTop: 2, borderRadius: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: c.line, paddingHorizontal: 10, paddingVertical: 6 }}>
            <AText soft style={{ lineHeight: 20, textDecorationLine: 'line-through' }}>
              {m.body}
            </AText>
            <AText soft size={12} style={{ marginTop: 4, lineHeight: 16 }}>
              {removedNote}
            </AText>
          </View>
        ) : (
          <AText style={{ lineHeight: 20, opacity: m.pending ? 0.7 : 1 }}>{m.body}</AText>
        )}
      </View>
      {/* Over the row's corner: 44 by 44 for the finger, the dots at its top right. */}
      <Pressable onPress={() => onOptions(m)} accessibilityRole="button" accessibilityLabel={`Options for ${m.mine ? 'your' : `${who.name}’s`} message of ${time}`} style={({ pressed }) => ({ position: 'absolute', top: 0, right: 0, width: 44, height: 44, alignItems: 'flex-end', opacity: pressed ? 0.5 : 1 })}>
        <MoreHorizontal size={16} strokeWidth={1.75} color={c.soft} />
      </Pressable>
    </Pressable>
  );
}

type Card = { kind?: string; title?: string; meta?: string; status?: string; lines?: string[]; link?: string };

/** A system message: news as a card (a cup's). */
function SystemCard({ m, links }: { m: ArenaMessage; links: boolean }) {
  const { c } = useArena();
  const d = (m.data ?? {}) as Card;
  // The server's links are the web's paths; only the Arena's own are followed from here.
  const href = links && d.link?.startsWith('/arena') ? hrefForLink(d.link, 'student') : null;
  return (
    <ArCard pad={12}>
      <Label>{d.kind ?? 'News'}</Label>
      {!!d.title && (
        <AText weight="semiBold" style={{ marginTop: 2 }}>
          {d.title}
        </AText>
      )}
      {!!d.meta && (
        <AText size={12} soft>
          {d.meta}
        </AText>
      )}
      {!!d.status && (
        <AText size={12} weight="semiBold" color={c.brand}>
          {d.status}
        </AText>
      )}
      {d.lines?.map((l) => (
        <AText key={l} size={13}>
          {l}
        </AText>
      ))}
      {href && (
        <Pressable onPress={() => router.push(href)} accessibilityRole="link" accessibilityLabel={`Open ${d.title ?? 'it'}`} style={{ alignSelf: 'flex-start', minHeight: 44, minWidth: 44, justifyContent: 'center', marginBottom: -8 }}>
          {({ pressed }) => (
            <AText size={13} weight="bold" color={c.brand} style={{ opacity: pressed ? 0.6 : 1 }}>
              Open
            </AText>
          )}
        </Pressable>
      )}
    </ArCard>
  );
}
