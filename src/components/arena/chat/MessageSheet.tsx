import { Ban, Flag, Pencil, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useEditMessage, type ArenaMessage } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';

import { ArBtn, AText } from '../parts';
import { ArField, ArSheet } from '../sheet';
import { useArena } from '../theme';

/**
 * A message's actions, as a sheet (on the web they are a menu that shows on
 * hover): edit or delete one's own, report or block someone else's. Editing
 * happens here too, in the same sheet: one sheet that changes what it shows,
 * never one closing as another opens.
 *
 * Deleting, reporting and blocking are the chat's to do (it stays on screen
 * after the sheet has closed, so it hears how they went).
 */
export function MessageSheet({ m, channel, onClose, onDelete, onReport, onBlock }: { m: ArenaMessage; channel: string; onClose: () => void; onDelete: () => void; onReport: () => void; onBlock: () => void }) {
  const { c } = useArena();
  const edit = useEditMessage(channel);
  const [draft, setDraft] = useState<string | null>(null);
  const then = (act: () => void) => () => {
    act();
    onClose();
  };

  if (draft != null) {
    const error = !edit.isError ? null : edit.error instanceof ApiError && edit.error.code === 'slow_down' ? 'Slow down a little.' : describeError(edit.error);
    return (
      <ArSheet title="Edit the message" onClose={onClose} footer={<ArBtn solid label={edit.isPending ? 'Saving' : 'Save'} busy={edit.isPending} disabled={!draft.trim()} onPress={() => edit.mutate({ id: m.id, body: draft }, { onSuccess: onClose })} />}>
        <ArField value={draft} onChangeText={(t) => setDraft(t.slice(0, 500))} maxLength={500} multiline autoFocus accessibilityLabel="Edit the message" style={{ maxHeight: 160 }} />
        {!!error && (
          <AText size={13} color={c.red} style={{ marginTop: 8 }}>
            {error}
          </AText>
        )}
      </ArSheet>
    );
  }

  return (
    <ArSheet title="Message options" onClose={onClose}>
      <View style={{ borderLeftWidth: 2, borderLeftColor: c.line, paddingLeft: 10, marginBottom: 8 }}>
        <AText size={12} soft numberOfLines={1}>
          {m.mine ? 'You' : m.player?.name}
        </AText>
        <AText size={13} numberOfLines={2}>
          {m.body}
        </AText>
      </View>
      {m.mine ? (
        <>
          {!m.removed && <Action icon={Pencil} label="Edit" onPress={() => setDraft(m.body)} />}
          <Action icon={Trash2} label="Delete" say="Delete the message" danger onPress={then(onDelete)} />
        </>
      ) : (
        <>
          <Action icon={Flag} label="Report" say="Report the message" onPress={then(onReport)} />
          <Action icon={Ban} label="Block" say={`Block ${m.player?.name ?? 'this player'}`} onPress={then(onBlock)} />
        </>
      )}
    </ArSheet>
  );
}

function Action({ icon: I, label, say, danger = false, onPress }: { icon: LucideIcon; label: string; say?: string; danger?: boolean; onPress: () => void }) {
  const { c } = useArena();
  const ink = danger ? c.red : c.ink;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={say ?? `${label} the message`} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 6, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
      <I size={17} strokeWidth={1.75} color={ink} />
      <AText size={15} weight="semiBold" color={ink}>
        {label}
      </AText>
    </Pressable>
  );
}
