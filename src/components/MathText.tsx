import type { ReactNode } from 'react';
import { View } from 'react-native';

import { TexSvg } from '@/components/TexSvg';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import type { FontWeightName } from '@/design/typography';

const LATEX_DELIMITER_PATTERN = /\\\(|\\\[/;
const INLINE_MATH = /(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/;

type MathTextProps = {
  text: string | null | undefined;
  className?: string;
  fontSize?: number;
  /** The weight of the plain text (formulas are drawn by MathJax and keep theirs). */
  weight?: FontWeightName;
  /** Opens up spacing between lines — useful for multi-step explanations. */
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

  const size = fontSize ?? 16;
  const lineHeight = Math.round(size * 1.45);
  const formulaColor = className?.includes('text-ink-2') ? colors.ink2 : colors.ink;
  const lines = text.split('\n');

  return (
    <View style={looseLineHeight ? { gap: Math.round(size * 0.45) } : undefined}>
      {lines.map((line, rowIndex) => {
        const nodes: ReactNode[] = [];
        line.split(INLINE_MATH).forEach((part, k) => {
          if (!part) return;
          if (k % 2 === 0) {
            for (const w of part.match(/\S+\s*|\s+/g) ?? []) {
              nodes.push(
                <Text key={`${nodes.length}`} weight={weight} className={className} style={{ fontSize: size, lineHeight }}>
                  {w}
                </Text>,
              );
            }
          } else if (part.startsWith('\\[')) {
            nodes.push(
              <View key={`${nodes.length}`} style={{ width: '100%', alignItems: 'center', paddingVertical: 4 }}>
                <TexSvg tex={part.slice(2, -2)} display fontSize={size} color={formulaColor} />
              </View>,
            );
          } else {
            nodes.push(
              <View key={`${nodes.length}`} style={{ minHeight: lineHeight, justifyContent: 'center', marginRight: 2 }}>
                <TexSvg tex={part.slice(2, -2)} fontSize={size} color={formulaColor} />
              </View>,
            );
          }
        });
        return (
          <View key={rowIndex} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            {nodes}
          </View>
        );
      })}
    </View>
  );
}
