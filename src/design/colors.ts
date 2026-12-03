import { useColorScheme } from 'react-native';

import { useAppearanceMode } from '@/lib/appearance';

// The same tokens as src/global.css, for the places that take raw colour values
// instead of classNames: native headers and the tab bar, ActivityIndicator,
// RefreshControl, placeholder text, SVG. Keep the two in step.
//
// Read them through useColors() inside a component, never at module level: the
// palette changes with the colour scheme (the phone's setting, or the Appearance
// choice in Profile), and only a hook re-renders when it does.

const light = {
  bg: '#fbfbfb',
  surface: '#ffffff',
  surface2: '#f4f5f7',
  line: '#e6e8ec',
  lineSoft: 'rgba(145, 153, 177, 0.25)',
  lineStrong: '#c9ced8',
  ink: '#10131a',
  ink2: '#5b6472',
  ink3: '#666e7c',
  title: '#1a0b3d',
  // Primary actions. In dark it is a fill, not a text colour: text and links use accent.
  primary: '#3e008e',
  primaryDeep: '#2c0066',
  onPrimary: '#ffffff',
  accent: '#4b12a6',
  onAccent: '#ffffff',
  accentTint: '#efe7fb',
  good: '#157e3c',
  goodTint: '#dcfce7',
  watch: '#9c5f07',
  watchTint: '#fef3c7',
  bad: '#b91c1c',
  badTint: '#fee2e2',
  info: '#1d4ed8',
  infoTint: '#dbeafe',
  track: '#ebe5f5',
  fillGood: '#16a34a',
  fillWatch: '#d97706',
  fillBad: '#dc2626',
  // Category hues: a card's or a tag's own colour, used faintly.
  orange: '#c2410c',
  amber: '#9c5f07',
  green: '#157e3c',
  teal: '#0e7490',
  blue: '#1d4ed8',
  violet: '#6d28d9',
  pink: '#be185d',
  slate: '#5f6e84',
  math: '#0273ae',
  math2: '#0284c7',
  mathTint: '#e0f2fe',
  english: '#a21caf',
  english2: '#c026d3',
  englishTint: '#fae8ff',
  gold: '#f6c343',
  // Test screens: white, like Bluebook, with its blue for the chosen answer.
  paper: '#ffffff',
  paper2: '#f1f1f3',
  bar: '#ffffff',
  engine: '#2f44b7',
  engineSoft: '#8392d7',
  onEngine: '#ffffff',
  // Android's tonal surfaces (Material 3 containers, lowest to highest).
  tone0: '#ffffff',
  tone1: '#f7f5fa',
  tone2: '#f2eff7',
  tone3: '#ece8f3',
  tone4: '#e6e1ee',
};

export type Palette = typeof light;

const dark: Palette = {
  bg: '#161618',
  surface: '#1f1f22',
  surface2: '#29292d',
  line: '#323238',
  lineSoft: 'rgba(255, 255, 255, 0.08)',
  lineStrong: '#4a4a52',
  ink: '#eceef2',
  ink2: '#a3abb8',
  ink3: '#8a92a0',
  title: '#eceef2',
  primary: '#7c3aed',
  primaryDeep: '#5b21b6',
  onPrimary: '#ffffff',
  accent: '#b9a1ff',
  onAccent: '#160c2c',
  accentTint: '#2b2340',
  good: '#4ade80',
  goodTint: '#16301f',
  watch: '#facc15',
  watchTint: '#33290f',
  bad: '#f87171',
  badTint: '#3a1d1d',
  info: '#60a5fa',
  infoTint: '#172a45',
  track: '#2f2a3c',
  fillGood: '#4ade80',
  fillWatch: '#fbbf24',
  fillBad: '#f87171',
  orange: '#fb923c',
  amber: '#eab308',
  green: '#4ade80',
  teal: '#22d3ee',
  blue: '#60a5fa',
  violet: '#a78bfa',
  pink: '#f472b6',
  slate: '#94a3b8',
  math: '#38bdf8',
  math2: '#7dd3fc',
  mathTint: '#0f2b3d',
  english: '#e879f9',
  english2: '#f0abfc',
  englishTint: '#3a1840',
  gold: '#f6c343',
  paper: '#1b1b1e',
  paper2: '#27272b',
  bar: '#1b1b1e',
  engine: '#7d8cff',
  engineSoft: '#4b558f',
  onEngine: '#10131a',
  tone0: '#111113',
  tone1: '#1b1a1f',
  tone2: '#201f25',
  tone3: '#2a2930',
  tone4: '#35333c',
};

export const palettes = { light, dark } as const;

export type Scheme = keyof typeof palettes;

/** The colours a card, label or chart may take as its own: the brand and the category hues. */
export type Hue = 'primary' | 'accent' | 'orange' | 'amber' | 'green' | 'teal' | 'blue' | 'violet' | 'pink' | 'slate' | 'math' | 'english';

/** The colour scheme in effect: the Appearance choice, or the phone's setting. */
export function useScheme(): Scheme {
  // The choice comes through context, which reaches every component that reads
  // it, memoised or not. useColorScheme() alone only re-renders on changes the
  // phone reports, not on Appearance.setColorScheme() from JS.
  const mode = useAppearanceMode();
  const system = useColorScheme();
  if (mode !== 'system') return mode;
  return system === 'dark' ? 'dark' : 'light';
}

export function useColors(): Palette {
  return palettes[useScheme()];
}

/** A '#rrggbb' colour at the given opacity, for ripples, tints and scrims. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Fixed swatches for teacher initials: the avatar set's colours, the same six the web uses. */
export const swatches = {
  navy: '#122d47',
  offWhite: '#ede2cc',
  terracotta: '#b65d3c',
  mustard: '#cb9725',
  sage: '#7d9b81',
  sky: '#97c1d5',
  violet: '#7a4590',
} as const;
