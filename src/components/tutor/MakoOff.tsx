import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Mako } from '@/components/mascot/Mako';
import { Text } from '@/components/Text';
import { useAiGate } from '@/components/consent/AiPermission';
import { useColors } from '@/design/colors';

/** Where Mako would be, for someone who chose not to let their text go to an AI: that he is off, and the way to switch him on. */
export function MakoOff({ line = 'Mako is off, because you chose not to send your text to an AI.' }: { line?: string }) {
  const colors = useColors();
  const gate = useAiGate();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingLeft: 12, paddingRight: 6, paddingVertical: 8 }}>
      <Mako size={36} emotion="sleepy" still label="" />
      <Text variant="footnote" style={{ flex: 1, color: colors.ink2 }}>
        {line}
      </Text>
      <Button label="Switch on" variant="plain" onPress={() => gate.before(() => {}, true)} accessibilityHint="Asks you again" />
      {gate.sheet}
    </View>
  );
}
