import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { SectionTile } from '@/components/shell/SectionTile';
import { linksFor, sectionsFor } from '@/components/shell/sections';
import { SheetHeader } from '@/components/SheetHeader';
import { SheetScroll } from '@/components/SheetScroll';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useBookings } from '@/lib/api/bookings';
import { useHomeworkDay } from '@/lib/api/homework';
import { useMe } from '@/lib/api/queries';

// Every section, on one sheet: opened by the Home button when pressed on Home
// (or held anywhere). Sections as tiles in their own colours, under a heading
// each; quieter links below.
export default function SectionsSheet() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const me = useMe().data;
  const homeworkChecks = useHomeworkDay(!!me?.support).isSuccess;
  const bookings = useBookings().on;
  if (!me) return null;

  // The sheet closes first; a tab is switched to, a page is pushed over the tabs.
  function open(href: Href, tab?: boolean) {
    router.back();
    if (tab) router.navigate(href);
    else router.push(href);
  }

  return (
    <View style={{ flex: 1 }}>
      <SheetHeader title="Everything" onClose={() => router.back()} />
      <SheetScroll contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: insets.bottom + 24, gap: 8 }}>
        {sectionsFor(me, { homeworkChecks, bookings }).map((group) => (
          <View key={group.title} style={{ gap: 4 }}>
            <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink3, paddingHorizontal: 8, paddingTop: 8 }}>
              {group.title}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {group.sections.map((s) => (
                <Tappable key={s.key} onPress={() => open(s.href, s.tab)} radius={16} style={{ width: '25%' }} surfaceStyle={{ alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 2, minHeight: 104 }} accessibilityRole="button" accessibilityLabel={s.label}>
                  <SectionTile icon={s.icon} hue={s.hue} />
                  <Text variant="caption" numberOfLines={2} style={{ color: colors.ink, textAlign: 'center' }}>
                    {s.label}
                  </Text>
                </Tappable>
              ))}
            </View>
          </View>
        ))}
        <View style={{ height: 1, backgroundColor: colors.line, marginHorizontal: 8, marginVertical: 8 }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {linksFor(me).map((l) => (
            <Tappable key={l.label} onPress={() => open(l.href, l.tab)} radius={12} style={{ width: '50%' }} surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 8 }} accessibilityRole="button" accessibilityLabel={l.label}>
              <Icon as={l.icon} size={20} color={colors.ink2} />
              <Text variant="callout" weight="semiBold" numberOfLines={1} style={{ flex: 1, color: colors.ink }}>
                {l.label}
              </Text>
            </Tappable>
          ))}
        </View>
      </SheetScroll>
    </View>
  );
}
