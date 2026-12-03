import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Mako, type Emotion } from '@/components/mascot/Mako';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useSeason } from '@/lib/season';

/** Mako beside a speech bubble: he says the screen's line, or holds its question (`children`). */
export function MakoSays({ line, emotion = 'happy', size = 76, children }: { line?: string; emotion?: Emotion; size?: number; /** In place of the line: a question, with its own text rendering. */ children?: ReactNode }) {
  const colors = useColors();
  const { season } = useSeason();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Mako emotion={emotion} size={size} season={season} still />
      <View
        accessible={!children}
        style={{ flex: 1, borderRadius: 18, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12 }}>
        {children ?? (
          <Text variant="callout" weight="bold" style={{ color: colors.ink }}>
            {line}
          </Text>
        )}
      </View>
    </View>
  );
}
