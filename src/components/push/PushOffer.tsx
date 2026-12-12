import { BellRing } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useAppConfig } from '@/lib/api/accounts';
import { askForPush, putOffPushOffer, usePushOffer } from '@/lib/push/permission';

// The offer to switch notifications on: a card, never the system's question
// out of nowhere. Shown to someone signed in (Home, the notifications sheet)
// and to a parent, only while the question can still be asked and the server
// sends pushes at all. "Not now" puts it away (lib/push/permission).

type Words = { title: string; body: string; allow: string; notNow: string };

const WORDS: Words = {
  title: 'Turn on notifications',
  body: 'Know at once about new homework, exam times and results, and your lessons.',
  allow: 'Turn on',
  notNow: 'Not now',
};

export function PushOffer({ words = WORDS }: { /** A parent's, in their language. */ words?: Words }) {
  const colors = useColors();
  const offered = usePushOffer();
  const serverPushes = useAppConfig().data?.push === true;
  const [asking, setAsking] = useState(false);
  if (!offered || !serverPushes) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.accentTint }} accessibilityRole="summary">
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
        <Icon as={BellRing} size={20} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline" style={{ color: colors.ink }}>
          {words.title}
        </Text>
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {words.body}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <Button
            label={words.allow}
            variant="tonal"
            loading={asking}
            onPress={async () => {
              setAsking(true);
              // Whatever the answer, the offer has been made: the card goes (the permission is no longer "undetermined", or the question could not be shown).
              await askForPush();
              setAsking(false);
            }}
          />
          <Button label={words.notNow} variant="plain" onPress={putOffPushOffer} />
        </View>
      </View>
    </View>
  );
}
