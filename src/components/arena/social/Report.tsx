import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useReport, type ArenaCard, type ReportInput } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';

import { ArBtn, AText, Label } from '../parts';
import { ArField, ArSheet } from '../sheet';
import { useArena } from '../theme';

// Reporting a player to the office (the API's spec 32.7: `POST
// /v1/arena/reports`, kind `player`). The web's page sends "rude" at one
// click of its flag; under a thumb that is too easy to do by accident, so the
// phone asks what for (the API's five reasons) and takes a note.

type Reason = ReportInput['reason'];

const REASONS: { value: Reason; label: string }[] = [
  { value: 'rude', label: 'Rude or abusive' },
  { value: 'cheating', label: 'Cheating' },
  { value: 'spam', label: 'Spam' },
  { value: 'name', label: 'Their name' },
  { value: 'other', label: 'Something else' },
];

export function ReportPlayer({ player, onClose, onSent }: { player: ArenaCard; onClose: () => void; onSent: () => void }) {
  const { c } = useArena();
  const report = useReport();
  const [reason, setReason] = useState<Reason>('rude');
  const [note, setNote] = useState('');
  const send = () => report.mutate({ kind: 'player', target: String(player.id), reason, ...(note.trim() ? { note: note.trim() } : {}) }, { onSuccess: onSent });
  return (
    <ArSheet title={`Report ${player.name}`} onClose={onClose} footer={<ArBtn solid label={report.isPending ? 'Sending' : 'Send report'} busy={report.isPending} onPress={send} />}>
      <Label style={{ marginBottom: 4 }}>Report for</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Report for">
        {REASONS.map((r) => {
          const on = r.value === reason;
          return (
            <Pressable key={r.value} onPress={() => setReason(r.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={r.label} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
              <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: on ? c.brandFill : c.soft, alignItems: 'center', justifyContent: 'center' }}>{on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.brandFill }} />}</View>
              <AText size={15}>{r.label}</AText>
            </Pressable>
          );
        })}
      </View>
      <ArField value={note} onChangeText={setNote} placeholder="Anything to add (optional)" accessibilityLabel="A note for the office, optional" multiline maxLength={500} textAlignVertical="top" style={{ marginTop: 12, minHeight: 88 }} />
      {report.isError && (
        <AText size={13} color={c.red} style={{ marginTop: 8 }}>
          {describeError(report.error)}
        </AText>
      )}
    </ArSheet>
  );
}
