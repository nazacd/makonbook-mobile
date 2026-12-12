import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type DimensionValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

/**
 * A short task in a sheet over its screen (the web's Modal): a title with a
 * line under it and a close cross, the task scrolling in the middle, and the
 * buttons in a footer that stays put above the keyboard. The teachers' rating
 * and the support planner both use it.
 */
export function TaskSheet({ title, subtitle, above, onClose, footer, maxHeight = '90%', page, children }: { title: string; subtitle?: string; /** Small words over the title: "3 of 15". */ above?: string; onClose: () => void; footer?: ReactNode; maxHeight?: DimensionValue; /** What the sheet is showing, when it moves from one thing to the next: a new one starts at its top. */ page?: string | number; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ModalSheet onClose={onClose} maxHeight={maxHeight}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingLeft: 16, paddingRight: 8, paddingTop: 8, paddingBottom: 10 }}>
        <View style={{ flex: 1 }}>
          {!!above && (
            <Text variant="micro" style={{ color: colors.ink3 }}>
              {above}
            </Text>
          )}
          <Text variant="title3" accessibilityRole="header" numberOfLines={2} style={{ color: colors.ink }}>
            {title}
          </Text>
          {!!subtitle && (
            <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
              {subtitle}
            </Text>
          )}
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon as={X} size={20} color={colors.ink2} />
        </Pressable>
      </View>
      <ScrollView key={page} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: footer ? 16 : insets.bottom + 24, gap: 14 }}>
        {children}
      </ScrollView>
      {footer && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 14, borderTopWidth: 1, borderTopColor: colors.line }}>{footer}</View>}
    </ModalSheet>
  );
}
