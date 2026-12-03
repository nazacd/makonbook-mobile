import { MathJaxSvg } from 'react-native-mathjax-html-to-svg';

import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import type { FontWeightName } from '@/design/typography';

const LATEX_DELIMITER_PATTERN = /\\\(|\\\[/;

/**
 * MathJaxSvg parses its children as HTML before extracting TeX segments, so
 * raw `<`/`>`/`&` (common in inequality LaTeX like `\(x>2\)`) must be escaped
 * to entities first or they get misread as markup instead of text. HTML also
 * collapses plain `\n`, unlike RN's `<Text>`, so newlines are turned into
 * `<br/>` afterward to keep authored line breaks visible in both paths.
 */
function escapeForMathJax(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
}

type MathTextProps = {
  text: string | null | undefined;
  className?: string;
  fontSize?: number;
  /** The weight of the plain text (formulas are drawn by MathJax and keep theirs). */
  weight?: FontWeightName;
  /**
   * Opens up spacing between lines — useful for multi-step explanations.
   * MathJaxSvg lays each `<br/>`-separated line out as its own wrapped flex
   * row rather than a single Text block, so RN's `lineHeight` (which the
   * plain-text path below uses) has no effect there; `rowGap` on its
   * container is the equivalent knob for that path.
   */
  looseLineHeight?: boolean;
};

/**
 * True when the text is one formula and nothing else ("\\(2^3 \\cdot 2^4\\)"). MathJax's
 * glyphs read smaller than Nunito's at the same size, which doesn't matter
 * inside a sentence but does when the formula stands alone: callers draw those larger.
 */
export function onlyFormula(text: string | null | undefined): boolean {
  if (!text) return false;
  const t = text.trim();
  return t.startsWith('\\(') && t.endsWith('\\)') && t.indexOf('\\(', 2) === -1;
}

/** Renders a string that may mix plain prose with inline `\( ... \)` LaTeX. */
export function MathText({ text, className, fontSize, weight, looseLineHeight = false }: MathTextProps) {
  const colors = useColors();
  if (!text) return null;

  if (!LATEX_DELIMITER_PATTERN.test(text)) {
    return (
      // A size asked for holds for plain text too (in dp, whatever a size class would give), with a leading to match.
      <Text weight={weight} className={className} style={fontSize != null ? { fontSize, lineHeight: Math.round(fontSize * (looseLineHeight ? 1.6 : 1.45)) } : looseLineHeight ? { lineHeight: 16 * 1.6 } : undefined}>
        {text}
      </Text>
    );
  }

  return (
    <MathJaxSvg
      fontSize={fontSize ?? 16}
      color={colors.ink}
      fontCache
      style={looseLineHeight ? { rowGap: (fontSize ?? 16) * 0.6 } : undefined}>
      {escapeForMathJax(text)}
    </MathJaxSvg>
  );
}
