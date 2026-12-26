import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { BookOpen, House, Star, Users, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { TabBarSurface } from '@/components/shell/TabBarSurface';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { useParent } from '@/lib/parent/session';

// The parents' bar: four pages, each with its whole word under the icon. No
// button in the middle and nothing hidden behind another press, unlike the
// students' (components/shell/AppTabs).

/** Its height above the bottom inset: a little taller than the students', for larger words. */
export const PARENT_BAR = 68;

export function ParentTabs() {
  const colors = useColors();
  return (
    <Tabs tabBar={(props) => <Bar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="grades" />
      <Tabs.Screen name="diary" />
      <Tabs.Screen name="teachers" />
    </Tabs>
  );
}

function Bar({ state, navigation, insets }: BottomTabBarProps) {
  const { t } = useParent();
  const tabs: { name: string; label: string; icon: LucideIcon }[] = [
    { name: 'index', label: t.tabHome, icon: House },
    { name: 'grades', label: t.tabGrades, icon: Star },
    { name: 'diary', label: t.tabDiary, icon: BookOpen },
    { name: 'teachers', label: t.tabTeachers, icon: Users },
  ];
  const open = state.routes[state.index]?.name;
  return (
    <TabBarSurface style={{ paddingBottom: insets.bottom }}>
      <View accessibilityRole="tablist" style={{ height: PARENT_BAR, flexDirection: 'row', paddingHorizontal: 2 }}>
        {tabs.map((tab) => (
          // Pressed, a page opens as it is by itself: not on the line a notification led to.
          <Item key={tab.name} {...tab} selected={open === tab.name} onPress={() => navigation.navigate(tab.name, { child: undefined, day: undefined, group: undefined, week: undefined, exam: undefined })} />
        ))}
      </View>
    </TabBarSurface>
  );
}

function Item({ label, icon, selected, onPress }: { label: string; icon: LucideIcon; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tappable
      onPress={onPress}
      radius={16}
      rippleColor={withAlpha(colors.accent, 0.12)}
      pressedScale={0.94}
      style={{ flex: 1 }}
      surfaceStyle={{ height: PARENT_BAR, alignItems: 'center', justifyContent: 'center', gap: 3 }}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}>
      <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? colors.accentTint : 'transparent' }}>
        <Icon as={icon} size={24} color={selected ? colors.accent : colors.ink2} strokeWidth={selected ? 2.3 : 1.9} />
      </View>
      {/* The longest word is as wide as its quarter of a small phone: it shrinks before it is cut. */}
      <Text variant="footnote" weight={selected ? 'bold' : 'semiBold'} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: selected ? colors.accent : colors.ink2 }}>
        {label}
      </Text>
    </Tappable>
  );
}
