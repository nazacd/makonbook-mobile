import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors, withAlpha, type Hue } from '@/design/colors';

// The small uppercase label at the top of a card, with its icon on a chip in
// the card's colour: "NEXT CLASS", "THIS WEEK".
export function CardLabel({ icon, label, hue = 'primary' }: { icon: LucideIcon; label: string; hue?: Hue }) {
  const colors = useColors();
  // In dark the brand purple is a fill, too dim for text: its label uses the accent.
  const color = colors[hue === 'primary' ? 'accent' : hue];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 7,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: withAlpha(color, 0.14),
          borderWidth: 1,
          borderColor: withAlpha(color, 0.26),
        }}>
        <Icon as={icon} size={14} color={color} strokeWidth={2.2} />
      </View>
      <Text variant="micro" maxFontSizeMultiplier={1.3} style={{ color }}>
        {label}
      </Text>
    </View>
  );
}
