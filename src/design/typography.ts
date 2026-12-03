import { StyleSheet, type TextStyle } from 'react-native';

// Nunito, as on the web: one typeface for everything the app draws itself.
// The system font stays only where iOS and Android draw the text (tab bar
// labels, navigation bar titles, alerts). Loaded in the root layout (useFonts)
// before the launch screen goes away.
//
// Each weight is its own family name, so Android never synthesises a bold or a
// slant on top of it: set the family (or <Text weight="…">), never fontWeight
// or fontStyle. <Text> turns a fontWeight or an italic it is given into the
// matching family, so older styles keep working.
export const fonts = {
  medium: 'Nunito_500Medium',
  semiBold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
  mediumItalic: 'Nunito_500Medium_Italic',
  boldItalic: 'Nunito_700Bold_Italic',
  // The pixel face of the achievement toasts and slabs, and nothing else.
  pixel: 'Mojang-Regular',
  pixelBold: 'Mojang-Bold',
} as const;

export type FontWeightName = 'medium' | 'semiBold' | 'bold' | 'extraBold';

/** The Nunito family for a CSS-style weight; body text is 500, as on the web. */
export function familyFor(weight: TextStyle['fontWeight'] | FontWeightName | undefined, italic = false): string {
  const n = weight === 'bold' ? 700 : weight === 'semiBold' ? 600 : weight === 'extraBold' ? 800 : Number(weight) || 500;
  if (italic) return n >= 700 ? fonts.boldItalic : fonts.mediumItalic;
  if (n >= 800) return fonts.extraBold;
  if (n >= 700) return fonts.bold;
  if (n >= 600) return fonts.semiBold;
  return fonts.medium;
}

// One type scale for the app: the web's sizes and weights, a point larger where
// a phone needs it (body 16, micro 11). Hierarchy comes from size, weight and
// leading together; leading tightens as size grows. Big figures use
// fonts.extraBold with tabular numbers and about -0.03em tracking, at the size
// the screen needs.
export const type = StyleSheet.create({
  largeTitle: { fontSize: 32, lineHeight: 38, fontFamily: fonts.bold, letterSpacing: -0.6 },
  title: { fontSize: 26, lineHeight: 32, fontFamily: fonts.bold, letterSpacing: -0.4 },
  title2: { fontSize: 21, lineHeight: 27, fontFamily: fonts.bold, letterSpacing: -0.2 },
  title3: { fontSize: 18, lineHeight: 24, fontFamily: fonts.bold, letterSpacing: -0.1 },
  headline: { fontSize: 16, lineHeight: 22, fontFamily: fonts.bold },
  body: { fontSize: 16, lineHeight: 23, fontFamily: fonts.medium },
  callout: { fontSize: 15, lineHeight: 21, fontFamily: fonts.medium },
  subhead: { fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
  footnote: { fontSize: 13, lineHeight: 18, fontFamily: fonts.medium },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fonts.semiBold },
  // The tiny label beside a big number.
  micro: { fontSize: 11, lineHeight: 14, fontFamily: fonts.extraBold, letterSpacing: 1.1, textTransform: 'uppercase' },
});

export type TypeVariant = keyof typeof type;
