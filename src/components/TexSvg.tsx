import { memo, useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

// MathJax TeX -> SVG, rendered directly with SvgXml.
//
// Avoids react-native-mathjax-html-to-svg's wrapper component, which:
//   1. wraps every <SvgFromXml> inside a <Text> (on iOS Fabric, NSTextAttachment
//      shifts the inline view up by font.descender and clips the top of glyphs),
//   2. leaves `ex` units on width/height (truncated by parseInt on native and
//      read as CSS ex — ~6x too large — on web), and
//   3. rebuilds the TeX/SVG parser on every formula render.

type Adaptor = { innerHTML(node: unknown): string };
type MathDoc = { convert(tex: string, options: { display: boolean }): unknown };

let cached: { adaptor: Adaptor; doc: MathDoc } | null = null;

function engine() {
  if (cached) return cached;
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { mathjax } = require('react-native-mathjax-html-to-svg/mathjax/mathjax') as {
    mathjax: { document(html: string, opts: unknown): MathDoc };
  };
  const { TeX } = require('react-native-mathjax-html-to-svg/mathjax/input/tex') as {
    TeX: new (opts: unknown) => unknown;
  };
  const { SVG } = require('react-native-mathjax-html-to-svg/mathjax/output/svg') as {
    SVG: new (opts: unknown) => unknown;
  };
  const { liteAdaptor } = require('react-native-mathjax-html-to-svg/mathjax/adaptors/liteAdaptor') as {
    liteAdaptor(): Adaptor;
  };
  const { RegisterHTMLHandler } = require('react-native-mathjax-html-to-svg/mathjax/handlers/html') as {
    RegisterHTMLHandler(a: Adaptor): void;
  };
  const { AllPackages } = require('react-native-mathjax-html-to-svg/mathjax/input/tex/AllPackages') as {
    AllPackages: string[];
  };
  require('react-native-mathjax-html-to-svg/mathjax/util/entities/all.js');
  /* eslint-enable @typescript-eslint/no-require-imports */

  const adaptor = liteAdaptor();
  RegisterHTMLHandler(adaptor);
  const tex = new TeX({ packages: AllPackages, processEscapes: true });
  const svg = new SVG({ fontCache: 'local', mtextInheritFont: false, merrorInheritFont: false });
  cached = { adaptor, doc: mathjax.document('', { InputJax: tex, OutputJax: svg }) };
  return cached;
}

type MeasuredSvg = {
  xml: string;
  width: number;
  height: number;
  padTop: number;
  padBottom: number;
};

function renderTex(tex: string, display: boolean, fontSize: number, color: string, alignBaseline: boolean): MeasuredSvg | null {
  const { adaptor, doc } = engine();
  const raw = adaptor.innerHTML(doc.convert(tex, { display }));
  const open = /<svg[^>]*>/i.exec(raw)?.[0];
  if (!open) return null;

  const widthEx = parseFloat(/width="([\d.]+)[a-z]*"/i.exec(open)?.[1] ?? '0');
  const heightEx = parseFloat(/height="([\d.]+)[a-z]*"/i.exec(open)?.[1] ?? '0');
  if (!(widthEx > 0) || !(heightEx > 0)) return null;

  const alignEx = parseFloat(/vertical-align:\s*([-\d.]+)[a-z]*/i.exec(open)?.[1] ?? '0');
  const depthEx = Number.isFinite(alignEx) ? -alignEx : 0;
  const scale = fontSize / 2;
  const width = widthEx * scale;
  const height = heightEx * scale;

  // Keep inline glyphs (`a`, `m`, `y`, `x^2`) on the surrounding line's
  // baseline: capital letters sit 1.5ex tall with 0 depth (midpoint 0.75ex
  // above baseline), so pad whichever side brings the box's midpoint to 0.75ex.
  const delta = alignBaseline ? Math.max(-1.2, Math.min(1.2, 1.5 - (heightEx - 2 * depthEx))) : 0;
  const padTop = delta > 0 ? delta * scale : 0;
  const padBottom = delta < 0 ? -delta * scale : 0;

  // Strip MathJax's `ex` dimensions and inline style; SvgXml fills the exact
  // subpixel View box via width="100%" height="100%" without parseInt rounding.
  const cleanedOpen = open
    .replace(/\s*style="[^"]*"/gi, '')
    .replace(/\s*width="[^"]*"/gi, '')
    .replace(/\s*height="[^"]*"/gi, '');
  const xml = (cleanedOpen + raw.slice(open.length)).replace(/currentColor/gi, color);

  return { xml, width, height, padTop, padBottom };
}

export const TexSvg = memo(function TexSvg({
  tex,
  display = false,
  inlineStyle = false,
  fontSize,
  color,
}: {
  tex: string;
  /** Centered display block (`\[ ... \]`). */
  display?: boolean;
  /** Full-size fractions/limits inside an inline row (answer choices). */
  inlineStyle?: boolean;
  fontSize: number;
  color: string;
}) {
  const measured = useMemo(() => {
    const body = inlineStyle && !display ? `\\displaystyle ${tex}` : tex;
    return renderTex(body, display, fontSize, color, !display);
  }, [tex, display, inlineStyle, fontSize, color]);

  if (!measured) return null;
  return (
    <View style={{ paddingTop: measured.padTop, paddingBottom: measured.padBottom }}>
      <View style={{ width: measured.width, height: measured.height }}>
        <SvgXml xml={measured.xml} width="100%" height="100%" />
      </View>
    </View>
  );
});
