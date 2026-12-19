import { memo, useMemo } from 'react';
import { View } from 'react-native';
import { SvgAst } from 'react-native-svg';

import { useScheme } from '@/design/colors';
import { measureTex } from '@/lib/tex/engine';

// MathJax TeX -> SVG, drawn natively (lib/tex/engine: the engine, the course's
// macros and the cache every screen shares). The drawing is colour-free
// (`currentColor`) and fills the box it is given, so one conversion serves
// every size and colour; the course's highlights follow the theme.
//
// Not react-native-mathjax-html-to-svg's own wrapper component, which:
//   1. wraps every <SvgFromXml> inside a <Text> (on iOS Fabric, NSTextAttachment
//      shifts the inline view up by font.descender and clips the top of glyphs),
//   2. leaves `ex` units on width/height (truncated by parseInt on native and
//      read as CSS ex — ~6x too large — on web), and
//   3. rebuilds the TeX/SVG parser on every formula render.

export const TexSvg = memo(function TexSvg({
  tex,
  display = false,
  inlineStyle = false,
  fontSize,
  color,
  accessibilityLabel,
}: {
  tex: string;
  /** Centered display block (`\[ ... \]`). */
  display?: boolean;
  /** Full-size fractions/limits inside an inline row (answer choices). */
  inlineStyle?: boolean;
  fontSize: number;
  color: string;
  /** What a screen reader says for the formula; without it, the formula is silent. */
  accessibilityLabel?: string;
}) {
  const theme = useScheme();
  const measured = useMemo(() => {
    const body = inlineStyle && !display ? `\\displaystyle ${tex}` : tex;
    return measureTex(body, display, fontSize, theme, !display);
  }, [tex, display, inlineStyle, fontSize, theme]);

  if (!measured) return null;
  return (
    <View style={{ paddingTop: measured.padTop, paddingBottom: measured.padBottom }} accessible={!!accessibilityLabel} accessibilityRole={accessibilityLabel ? 'image' : undefined} accessibilityLabel={accessibilityLabel}>
      <View style={{ width: measured.width, height: measured.height }}>
        <SvgAst ast={measured.ast} override={{ width: '100%', height: '100%', color }} />
      </View>
    </View>
  );
});
