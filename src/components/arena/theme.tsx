import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import type { StreamState } from '@/lib/arena/stream';

// The Arena's own look (the API's spec 32; the web's ".arena" styles): a
// dark, editorial "chess site", deliberately unlike the rest of the app:
// serif numbers, mono clocks, square corners. Its own theme switch (the
// Arena's top bar, kept on this phone) chooses dark or light; dark unless set
// to light, whatever the app's appearance. Red means behind, wrong or lost;
// SATMAKON purple is the brand.

export type ArenaTheme = 'dark' | 'light';

const dark = {
  canvas: '#191919',
  surface: '#202020',
  surface2: '#2a2a2a',
  line: '#383838',
  ink: '#ededec',
  soft: '#a3a3a0',
  red: '#e0625e',
  redPale: '#3a2020',
  gold: '#d6aa55',
  goldPale: '#2e2610',
  green: '#7cc080',
  greenPale: '#1a281b',
  blue: '#6fb0e0',
  bluePale: '#142836',
  brand: '#b59cff',
  brandPale: '#2a2140',
  /** SATMAKON purple as a fill: the main button, the chosen segment, a switch on. */
  brandFill: '#7c3aed',
  white: '#ffffff',
};

const light: typeof dark = {
  canvas: '#fbfbfa',
  surface: '#ffffff',
  surface2: '#f4f3f0',
  line: '#e4e3df',
  ink: '#1a1a1a',
  soft: '#66655f',
  red: '#9f2f2d',
  redPale: '#fdebec',
  gold: '#855900',
  goldPale: '#fbf3db',
  green: '#2f5f33',
  greenPale: '#edf3ec',
  blue: '#1f6c9f',
  bluePale: '#e1f3fe',
  brand: '#3e008e',
  brandPale: '#efe7fb',
  brandFill: '#3e008e',
  white: '#ffffff',
};

export type ArenaColors = typeof dark;

/**
 * The Arena's typefaces: Newsreader for titles and figures, JetBrains Mono
 * for clocks, the app's Nunito for everything else. Loaded by the Arena's
 * layout, which draws nothing before they are there (AGENTS gotcha 23).
 */
export const arenaFonts = {
  serif: 'Newsreader_400Regular',
  serifMedium: 'Newsreader_500Medium',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

const THEME_KEY = '@makonbook/arena-theme';

type ArenaLook = { theme: ArenaTheme; c: ArenaColors; setTheme: (t: ArenaTheme) => void; stream: StreamState };

const ArenaContext = createContext<ArenaLook>({ theme: 'dark', c: dark, setTheme: () => {}, stream: 'connecting' });

/** The Arena's colours, its theme and its switch, and how the stream stands (for "Connection problem"). */
export const useArena = () => use(ArenaContext);

export function ArenaLookProvider({ stream, children }: { stream: StreamState; children: ReactNode }) {
  const [theme, set] = useState<ArenaTheme>('dark');
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .catch(() => null)
      .then((v) => {
        if (v === 'light') set('light');
      });
  }, []);
  const setTheme = (t: ArenaTheme) => {
    set(t);
    AsyncStorage.setItem(THEME_KEY, t).catch(() => {});
  };
  return <ArenaContext value={{ theme, c: theme === 'light' ? light : dark, setTheme, stream }}>{children}</ArenaContext>;
}
