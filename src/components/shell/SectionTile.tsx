import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useColors, useScheme, type Hue } from '@/design/colors';

/**
 * A section's mark: its icon on a rounded square of its own colour. The same
 * tile wherever the section is named, so the colour comes to mean the place.
 */
export function SectionTile({ icon, hue, size = 56 }: { icon: LucideIcon; hue: Hue; size?: number }) {
  const colors = useColors();
  const scheme = useScheme();
  // The hues are dark in the light theme and light in the dark one (they double as text colours): the glyph takes
  // the other end. The brand purple is a fill in both.
  const glyph = hue === 'primary' ? colors.onPrimary : scheme === 'dark' ? '#17151c' : '#ffffff';
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.29, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors[hue] }}>
      <Icon as={icon} size={size * 0.46} color={glyph} strokeWidth={2} />
    </View>
  );
}
