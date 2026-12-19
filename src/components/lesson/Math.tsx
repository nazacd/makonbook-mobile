import { memo, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/Text';
import { TexSvg } from '@/components/TexSvg';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { displayOnly, pieces, speakTex, splitChain } from '@/lib/lesson/tex';
import { texOk, texWidth, type TexJob } from '@/lib/tex/engine';

// The lesson reader's text (the web's components/lesson/Math.tsx): plain
// English with maths in \( \) and \[ \] and **bold**, nothing else (the
// curriculum's docs/lesson-format.md). A paragraph is a wrapping row of words
// and formulas (as RichContent lays out a question), so a formula sits in the
// line where it is written; a formula shown on its own (Chain) wraps before
// each "=", and a piece still wider than the column scrolls sideways inside
// its own box, never the page. Each paragraph is one element for a screen
// reader, its formulas read in plain words.
//
// What a screen draws is also listed as jobs (`richJobs`, `chainJobs`,
// `parasJobs`: the very TeX the components convert), so a step's formulas can
// be converted before it is shown (lib/tex/engine `prewarm`).

/** The body text's size in the reader, and a formula shown on its own (MathJax's glyphs read smaller than Nunito's). */
export const BODY = 16;
export const DISPLAY = 18;

const shown = (tex: string) => `\\displaystyle ${tex}`;

/** The pieces a formula shown on its own is drawn in. */
function chainParts(tex: string): string[] {
  const split = splitChain(tex);
  // A piece MathJax can't read alone (a bracket split in two): the whole formula in one piece.
  return split.length > 1 && split.every((p) => texOk(shown(p))) ? split : [tex];
}

/** One formula, inline. `big`: at display size (an exercise's problem, an answer). */
export const Tex = memo(function Tex({ tex, big = false, size = BODY, color }: { tex: string; big?: boolean; size?: number; color?: string }) {
  const colors = useColors();
  return <TexSvg tex={big ? shown(tex) : tex} fontSize={size} color={color ?? colors.ink} />;
});

/** A formula shown on its own: in pieces that wrap before each "=", each at display size; a piece wider than the column scrolls sideways. */
export const Chain = memo(function Chain({ tex, center = false, size = DISPLAY, color }: { tex: string; center?: boolean; size?: number; color?: string }) {
  const colors = useColors();
  const parts = useMemo(() => chainParts(tex), [tex]);
  const [width, setWidth] = useState(0);
  const ink = color ?? colors.ink;
  return (
    <View
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessible
      accessibilityRole="image"
      accessibilityLabel={speakTex(tex)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: center ? 'center' : 'flex-start', columnGap: 8, rowGap: 4 }}>
      {parts.map((p, i) => {
        const t = shown(p);
        const piece = <TexSvg tex={t} fontSize={size} color={ink} />;
        return width > 0 && texWidth(t, size) > width ? (
          <ScrollView key={i} horizontal style={{ width }} contentContainerStyle={{ paddingBottom: 6 }} showsHorizontalScrollIndicator nestedScrollEnabled>
            {piece}
          </ScrollView>
        ) : (
          <View key={i}>{piece}</View>
        );
      })}
    </View>
  );
});

/** Text with its formulas in plain words, for a screen reader. */
export function spoken(text: string): string {
  return pieces(text)
    .map((p) => (p.kind === 'text' ? p.text : ` ${speakTex(p.tex)}${p.tail} `))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

type RichProps = {
  text: string;
  /** Inline formulas at display size (an exercise's problem). */
  big?: boolean;
  size?: number;
  color?: string;
  /** The whole line in bold (a title). */
  bold?: boolean;
  /** Centre the line (a caption). */
  center?: boolean;
};

/** A line of text with its maths, laid out word by word so the formulas sit in the line. */
export const Rich = memo(function Rich({ text, big = false, size = BODY, color, bold = false, center = false }: RichProps) {
  const colors = useColors();
  const ink = color ?? colors.ink;
  const lineHeight = Math.round(size * 1.5);
  const list = useMemo(() => pieces(text), [text]);
  const rows: ReactNode[] = [];
  let line: ReactNode[] = [];
  const justify = center ? 'center' : 'flex-start';
  const flush = () => {
    if (line.length)
      rows.push(
        <View key={`r${rows.length}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: justify }}>
          {line}
        </View>,
      );
    line = [];
  };
  list.forEach((p, i) => {
    const heavy = bold || p.bold;
    const style = { fontSize: size, lineHeight, color: ink, fontFamily: heavy ? fonts.bold : fonts.medium };
    const prev = list[i - 1];
    const next = list[i + 1];
    if (p.kind === 'text') {
      // After an inline formula the space is the formula's margin, so a line never starts with a blank.
      const text = prev?.kind === 'math' && !prev.display ? p.text.replace(/^\s+/, '') : p.text;
      // Each word with the space after it, so lines can break between words.
      (text.match(/\S+\s*|\s+/g) ?? []).forEach((w, k) =>
        line.push(
          <Text key={`${i}-${k}`} style={style}>
            {w}
          </Text>,
        ),
      );
    } else if (p.display) {
      flush();
      rows.push(
        <View key={`d${i}`} style={{ paddingVertical: 4 }}>
          <Chain tex={p.tex} center size={DISPLAY} color={ink} />
        </View>,
      );
    } else {
      // The formula, with the punctuation after it kept on its line, and a space's width after it when the text has one.
      const spaced = next?.kind === 'text' && /^\s/.test(next.text);
      line.push(
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', minHeight: lineHeight, marginRight: spaced ? Math.round(size * 0.28) : 1 }}>
          <TexSvg tex={big ? shown(p.tex) : p.tex} fontSize={big ? size + 1 : size} color={ink} />
          {p.tail ? <Text style={style}>{p.tail}</Text> : null}
        </View>,
      );
    }
  });
  flush();
  return (
    <View accessible accessibilityLabel={spoken(text)} style={{ alignSelf: 'stretch' }}>
      {rows}
    </View>
  );
});

/** Paragraphs: one per string; a paragraph that is one \[ \] is a displayed formula. */
export function Paras({ body, size = BODY, color, gap = 12 }: { body: string[] | undefined; size?: number; color?: string; gap?: number }) {
  if (!body?.length) return null;
  return (
    <View style={{ gap }}>
      {body.map((p, i) => {
        const display = displayOnly(p);
        return display != null ? (
          <View key={i} style={{ paddingVertical: 4 }}>
            <Chain tex={display} center color={color} />
          </View>
        ) : (
          <Rich key={i} text={p} size={size} color={color} />
        );
      })}
    </View>
  );
}

// --- What a screen will draw, as jobs for the cache --------------------------

/** A formula shown on its own: every piece it may be drawn in. */
export function chainJobs(tex: string): TexJob[] {
  const split = splitChain(tex);
  return [...split.map((p) => ({ tex: shown(p) })), ...(split.length > 1 ? [] : [{ tex: shown(tex) }])];
}

/** A line of text: its inline formulas (as drawn), and its displayed ones. */
export function richJobs(text: string | null | undefined, big = false): TexJob[] {
  if (!text) return [];
  return pieces(text).flatMap((p) => (p.kind === 'text' ? [] : p.display ? chainJobs(p.tex) : [{ tex: big ? shown(p.tex) : p.tex }]));
}

/** Paragraphs. */
export function parasJobs(body: string[] | null | undefined): TexJob[] {
  return (body ?? []).flatMap((p) => {
    const display = displayOnly(p);
    return display != null ? chainJobs(display) : richJobs(p);
  });
}
