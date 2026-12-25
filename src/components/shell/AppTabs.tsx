import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { House, LayoutGrid } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';

import type { AppTabsProps, TabDef } from './AppTabs.types';
import { TabBarSurface, useBarColor } from './TabBarSurface';

export type * from './AppTabs.types';

// The app's own tab bar (after the SATASHKENT app's): the tabs on either side
// of a round Home button that stands a little above the bar. Home is always
// one press away; pressed on Home, the button opens every section.

/** The bar's height above the bottom inset. */
export const BAR_HEIGHT = 64;
const HOME = 60;
/** How far the Home button stands above the bar's top edge. */
const LIFT = 14;

/**
 * Bottom padding for a tab screen's scroll content: on Android the bar sits in
 * the page's flow (`useBarColor()` is non-null); on iOS the glass bar floats
 * over the bottom of the screen so content scrolls under it.
 */
export function useTabBottomPadding(aboveBar = 96): number {
  const insets = useSafeAreaInsets();
  const bar = useBarColor();
  return bar ? aboveBar : insets.bottom + BAR_HEIGHT + aboveBar;
}

/**
 * Top padding for a tab screen's scroll content, which starts under the status
 * bar. On iOS the scroll view takes that inset itself
 * (`contentInsetAdjustmentBehavior="automatic"`, which also keeps the refresh
 * spinner below the status bar), so only `extra` is added: adding the inset
 * here as well left its height empty above every tab. Android's scroll view
 * adjusts nothing, so there the inset is part of the padding.
 */
export function useTabTopPadding(extra = 8): number {
  const insets = useSafeAreaInsets();
  const bar = useBarColor();
  return bar ? insets.top + extra : extra;
}

/** Android: the keyboard pushes the window up, and the bar with it; it steps aside while someone types. */
function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

export function AppTabs({ tabs }: AppTabsProps) {
  const colors = useColors();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} tabs={tabs} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
    </Tabs>
  );
}

function TabBar({ state, navigation, insets, tabs }: BottomTabBarProps & { tabs: TabDef[] }) {
  const keyboard = useKeyboardShown();
  if (keyboard) return null;
  const open = state.routes[state.index]?.name;
  const half = Math.ceil(tabs.length / 2);
  const side = (list: TabDef[]) => (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {list.map((tab) => (
        <TabItem key={tab.name} tab={tab} selected={open === tab.name} onPress={() => (tab.href ? router.push(tab.href) : navigation.navigate(tab.name))} />
      ))}
    </View>
  );
  return (
    <TabBarSurface style={{ paddingBottom: insets.bottom }}>
      <View accessibilityRole="tablist" style={{ height: BAR_HEIGHT, flexDirection: 'row', paddingHorizontal: 4 }}>
        {side(tabs.slice(0, half))}
        {/* Where the Home button stands (it is drawn by the layout, over the bar). */}
        <View style={{ width: HOME + 20 }} />
        {side(tabs.slice(half))}
      </View>
    </TabBarSurface>
  );
}

function TabItem({ tab, selected, onPress }: { tab: TabDef; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Tappable
      onPress={onPress}
      radius={16}
      rippleColor={withAlpha(colors.accent, 0.12)}
      pressedScale={0.94}
      style={{ flex: 1 }}
      surfaceStyle={{ height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 3 }}
      accessibilityRole={tab.href ? 'button' : 'tab'}
      accessibilityState={tab.href ? undefined : { selected }}
      accessibilityLabel={tab.label}>
      {/* The open tab: a pill of the accent's tint behind its icon. */}
      <View style={{ width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? colors.accentTint : 'transparent' }}>
        <Icon as={tab.icon} size={22} color={selected ? colors.accent : colors.ink2} strokeWidth={selected ? 2.2 : 1.75} />
      </View>
      <Text variant="caption" maxFontSizeMultiplier={1.15} numberOfLines={1} style={{ color: selected ? colors.ink : colors.ink2 }}>
        {tab.label}
      </Text>
    </Tappable>
  );
}

/**
 * The round button in the middle of the bar, drawn by the tabs layout over it
 * (a view can't take touches outside its parent on Android, and it stands
 * above the bar). Elsewhere it goes Home; on Home it opens every section.
 */
export function HomeButton({ onHome, homeLabel, onPress, onLongPress }: { onHome: boolean; /** "Home", or a teacher's "Today". */ homeLabel: string; onPress: () => void; onLongPress: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bar = useBarColor();
  const keyboard = useKeyboardShown();
  if (keyboard) return null;
  const ring = bar ? 4 : 0;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + BAR_HEIGHT - HOME + LIFT - ring, alignItems: 'center' }}>
      <Tappable
        onPress={onPress}
        onLongPress={onLongPress}
        radius={(HOME + ring * 2) / 2}
        rippleColor={withAlpha('#ffffff', 0.25)}
        // The ring is the bar's colour, so the button reads as set into it; on glass it floats on a shadow instead.
        style={{ borderRadius: (HOME + ring * 2) / 2, backgroundColor: bar ?? 'transparent', elevation: bar ? 0 : 6, shadowColor: '#000', shadowOpacity: bar ? 0 : 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}
        surfaceStyle={{ padding: ring }}
        accessibilityRole="button"
        accessibilityLabel={onHome ? 'All sections' : homeLabel}
        accessibilityHint={onHome ? undefined : 'Hold to see all sections'}>
        <View style={{ width: HOME, height: HOME, borderRadius: HOME / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
          <Icon as={onHome ? LayoutGrid : House} size={26} color={colors.onPrimary} strokeWidth={2} />
        </View>
      </Tappable>
    </View>
  );
}
