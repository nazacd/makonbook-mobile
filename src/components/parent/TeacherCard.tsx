import { Phone, Send } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ListRow } from '@/components/ListRow';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { Section } from '@/components/Section';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { formatUzPhone } from '@/lib/api/accounts';
import { ApiError, apiUrl } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useSetTelegram, useTeacherCard, type TeacherCard } from '@/lib/api/parentCard';
import type { Profile } from '@/lib/api/types';
import { normalCase } from '@/lib/groups';

/** In a teacher's More: exactly what parents of their students see of them, and the one thing they choose themselves. Gone with an older API. */
export function WhatParentsSee({ me }: { me: Profile }) {
  const colors = useColors();
  const card = useTeacherCard();
  const [editing, setEditing] = useState(false);
  if (!card) return null;
  const name = normalCase(`${me.first_name} ${me.last_name}`);
  return (
    <>
      <Section title="What parents see" footer="Parents of your students see this in their app, to call or write to you. The phone number comes from the school: if it is wrong, tell the office.">
        <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
          <Avatar kind="teacher" firstName={me.first_name} lastName={me.last_name} id={me.id} size={52} photoUrl={apiUrl(card.photo_url)} />
          <View style={{ flex: 1 }}>
            <Text variant="headline" style={{ color: colors.ink }}>
              {name}
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {card.photo_url ? 'Your photo from the school' : 'No photo from the school: they see your initials'}
            </Text>
          </View>
        </View>
        <ListRow icon={Phone} label="Phone" value={card.phone ? (card.phone.startsWith('+998') ? `+998 ${formatUzPhone(card.phone)}` : card.phone) : 'None'} separator />
        <ListRow icon={Send} label="Telegram" value={card.telegram_username ? `@${card.telegram_username}` : 'Not set'} separator onPress={() => setEditing(true)} />
      </Section>
      {editing && <EditTelegram card={card} onClose={() => setEditing(false)} />}
    </>
  );
}

/** What was typed or pasted, as a bare username: "@kamola_math", "https://t.me/kamola_math". */
export const bareTelegram = (text: string) =>
  text
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(t|telegram)\.me\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
/** Telegram's own rule: 5 to 32 letters, digits and underscores, a letter first. */
const RIGHT = /^[a-z][a-z0-9_]{4,31}$/i;

function EditTelegram({ card, onClose }: { card: TeacherCard; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const save = useSetTelegram();
  const [text, setText] = useState(card.telegram_username ?? '');
  const name = bareTelegram(text);
  const wrong = name !== '' && !RIGHT.test(name);
  const set = (username: string | null) =>
    save.mutate(username, {
      onSuccess: () => {
        haptics.success();
        onClose();
      },
      onError: () => haptics.error(),
    });
  const refused = save.error instanceof ApiError && save.error.code === 'invalid_telegram_username';
  return (
    <ModalSheet onClose={onClose} paddingBottom={Math.max(insets.bottom, 12) + 4}>
      <View style={{ paddingHorizontal: 16, paddingTop: 12 + fieldTopRoom, gap: 14 }}>
        <TextField
          label="Telegram username"
          prefix="@"
          value={text}
          onChangeText={(v) => {
            setText(v);
            save.reset();
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          maxLength={80}
          returnKeyType="done"
          error={refused || (wrong && name.length >= 5) ? 'A Telegram username has 5 to 32 letters, numbers and _.' : null}
          on="surface"
        />
        <Text variant="callout" weight="semiBold" style={{ color: colors.ink }}>
          All parents of your students will see it.
        </Text>
        {save.isError && !refused && <Notice tone="error" message={describeError(save.error)} />}
        <Button label="Save" onPress={() => set(name)} loading={save.isPending && save.variables != null} disabled={!RIGHT.test(name) || name === card.telegram_username || save.isPending} />
        {card.telegram_username && <Button label="Remove it" variant="destructive" onPress={() => set(null)} loading={save.isPending && save.variables === null} disabled={save.isPending} />}
      </View>
    </ModalSheet>
  );
}
