import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/Text';
import { useScheme } from '@/design/colors';
import { achievementFrames, achievementItems, type AchievementItem } from '@/design/assets';
import { fonts } from '@/design/typography';

// The achievements' own look, mirrored from the web: a slab like the old
// games' toasts (a hard edge, two inner lines, the pixel font with a hard
// shadow), the 16-pixel item icons, and the frames of the tree. Light slabs
// in the light theme, the games' dark ones in the dark theme.

const SLAB = {
  light: {
    bg: '#ececf0', edge: '#8e8e9a', inner: '#ffffff', inner2: '#c9c9d2',
    head: '#8a6400', headChallenge: '#a21caf', headQuest: '#0e7490', headNone: '#5f5f6a',
    title: '#1b1b1f', shadow: 'rgba(0, 0, 0, 0.22)', sub: '#5b6472', bar: '#c9c9d2',
    lockedEdge: '#b9b9c3', lockedText: '#6b6b76', lockedTitle: '#4a4a56',
  },
  dark: {
    bg: '#1f1f22', edge: '#6b6b74', inner: '#121214', inner2: '#3a3a40',
    head: '#ffff55', headChallenge: '#ff55ff', headQuest: '#55ffff', headNone: '#aaaaaa',
    title: '#ffffff', shadow: 'rgba(0, 0, 0, 0.55)', sub: '#b3b3bd', bar: '#3a3a40',
    lockedEdge: '#45454c', lockedText: '#9a9aa6', lockedTitle: '#c9c9d2',
  },
} as const;

export type SlabKind = 'achievement' | 'goal' | 'challenge' | 'quest' | 'none';
export type SlabColors = (typeof SLAB)['light' | 'dark'];

export function useSlabColors(): SlabColors {
  return SLAB[useScheme()];
}

/** The colour of a slab's first line, by what it announces. */
export function headColor(mc: SlabColors, kind: SlabKind, locked = false): string {
  if (locked) return mc.lockedText;
  return kind === 'challenge' ? mc.headChallenge : kind === 'quest' || kind === 'goal' ? mc.headQuest : kind === 'none' ? mc.headNone : mc.head;
}

/** The slab itself: an icon at the start, then whatever it says. */
export function Slab({ icon, dim = false, locked = false, children, style }: { icon: AchievementItem; /** The icon greyed: not earned yet. */ dim?: boolean; locked?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const mc = useSlabColors();
  return (
    <View style={[{ borderWidth: 2, borderColor: locked ? mc.lockedEdge : mc.edge, backgroundColor: mc.bg }, style]}>
      <View style={{ borderWidth: 2, borderColor: mc.inner }}>
        <View style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: mc.inner2, paddingVertical: 6, paddingLeft: 4, paddingRight: 10 }}>
          <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <ItemIcon name={icon} size={32} dim={dim} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>{children}</View>
        </View>
      </View>
    </View>
  );
}

/** A slab's line in the pixel font, with its hard shadow. */
export function SlabText({ children, color, size = 16, lines = 1 }: { children: ReactNode; color: string; size?: number; lines?: number }) {
  const mc = useSlabColors();
  return (
    <Text
      numberOfLines={lines}
      maxFontSizeMultiplier={1.2}
      style={{ fontFamily: fonts.pixel, fontSize: size, lineHeight: size + 4, color, textShadowColor: mc.shadow, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0 }}>
      {children}
    </Text>
  );
}

/** One of the 16-pixel items, at a whole multiple of 16. */
export function ItemIcon({ name, size = 32, dim = false }: { name: AchievementItem; size?: number; dim?: boolean }) {
  return <Image source={achievementItems[name]} style={{ width: size, height: size, opacity: dim ? 0.4 : 1 }} contentFit="contain" aria-hidden />;
}

export type FrameShape = keyof typeof achievementFrames;

/** An icon in its frame: the shape says what kind it is, the colour whether it's earned. */
export function Badge({ icon, shape, done, size = 52, dim = false, sunk = false }: { icon: AchievementItem; shape: FrameShape; done: boolean; size?: number; dim?: boolean; /** Further off in the tree: the frame sinks into the rock. */ sunk?: boolean }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={achievementFrames[shape][done ? 'done' : 'todo']} style={{ position: 'absolute', width: size, height: size, opacity: sunk ? 0.55 : 1 }} contentFit="contain" aria-hidden />
      <ItemIcon name={icon} size={size >= 76 ? 48 : 32} dim={dim} />
    </View>
  );
}
