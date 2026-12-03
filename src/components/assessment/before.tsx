import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

// The page before a test (a mock test's, the Level Check's): its facts as
// rows in a card, and what to expect as lines with small icons.

/** A fact about the test: what it is on the left, its value on the right. */
export function Fact({ icon, label, value, last = false, link = false }: { icon: LucideIcon; label: string; value: string; last?: boolean; /** Leads somewhere: its value takes the accent. */ link?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line }}>
      <Icon as={icon} size={18} color={colors.ink2} />
      <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
        {label}
      </Text>
      <Text variant="subhead" weight="bold" style={{ color: link ? colors.accent : colors.ink, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      {link && <Icon as={ChevronRight} size={16} color={colors.accent} />}
    </View>
  );
}

/** One thing to expect while taking it. */
export function Expect({ icon, children }: { icon: LucideIcon; children: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Icon as={icon} size={17} color={colors.ink2} />
      <Text variant="subhead" style={{ color: colors.ink2, flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}
