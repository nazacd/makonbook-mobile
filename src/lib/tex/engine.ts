import { parse, type JsxAST } from 'react-native-svg';

// MathJax on the phone: TeX -> SVG in JavaScript (MathJax 3.2.2, the build
// react-native-mathjax-html-to-svg carries: TeX input with every package, SVG
// output), drawn natively by react-native-svg. No web view, no native module.
//
// Converting a formula is the expensive part (a lesson step has 100–300 of
// them, and the JS engine on a phone has no JIT), so every conversion is kept
// in one LRU cache shared by every screen, keyed by the TeX alone: the same
// formula at another size or in another colour is the same drawing, scaled by
// its box and coloured through `currentColor` (the `color` the drawing is
// given). The parsed drawing is kept with it, one per theme (the course's two
// highlights have a darker and a lighter colour). Going back to a step, or
// to an exercise, finds every formula there.
//
// The course's macros: \hla{…} and \hlb{…}, the first and the second term
// (blue and orange: the figures use the same two), here in MathJax's form.
// The API sends them in KaTeX's form (`\textcolor{2f5fd0}{#1}`), which
// MathJax draws without the colour, so they are not used: the phone defines
// its own. In a macro's body a single "#2…" would be read as argument 2, so
// the colour's hash is doubled; LaTeX's `[HTML]{…}` model is not defined in
// this build. The checked form (the curriculum's MathJax check of all 34,328
// formulas of the course, with these macros: none fails).

/** The highlights' colours: as written (light), and in the dark theme (the web's tokens). */
export const HIGHLIGHT = {
  a: { light: '#2f5fd0', dark: '#7ea6ff' },
  b: { light: '#d9621a', dark: '#ff9b5e' },
} as const;

export type MacroTable = Record<string, [string, number]>;

/** \hla and \hlb, always defined. Drawn in the light colours; the dark theme swaps them in the drawing. */
export const COURSE_MACROS: MacroTable = {
  hla: [`\\textcolor{#${HIGHLIGHT.a.light}}{#1}`, 1],
  hlb: [`\\textcolor{#${HIGHLIGHT.b.light}}{#1}`, 1],
};

type Adaptor = { innerHTML(node: unknown): string };
type MathDoc = { convert(tex: string, options: { display: boolean }): unknown };
type Engine = { adaptor: Adaptor; doc: MathDoc };

let cached: Engine | null = null;

function engine(): Engine {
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
  const tex = new TeX({ packages: AllPackages, processEscapes: true, macros: COURSE_MACROS });
  const svg = new SVG({ fontCache: 'local', mtextInheritFont: false, merrorInheritFont: false });
  cached = { adaptor, doc: mathjax.document('', { InputJax: tex, OutputJax: svg }) };
  return cached;
}

/** A small least-recently-used map: a Map keeps insertion order, so the first key is the oldest. */
class LRU<K, V> {
  private map = new Map<K, V>();
  constructor(private readonly max: number) {}
  get(k: K): V | undefined {
    const v = this.map.get(k);
    if (v !== undefined) {
      this.map.delete(k);
      this.map.set(k, v);
    }
    return v;
  }
  has(k: K) {
    return this.map.has(k);
  }
  set(k: K, v: V) {
    this.map.delete(k);
    this.map.set(k, v);
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value as K);
  }
  get size() {
    return this.map.size;
  }
}

export type Theme = 'light' | 'dark';

/** One converted formula: its size in ex, and the drawing (per theme, parsed when first drawn). */
type Converted = {
  widthEx: number;
  heightEx: number;
  depthEx: number;
  /** MathJax could not read it (an unknown command, an unbalanced brace): drawn as MathJax's error. */
  error: boolean;
  xml: string;
  ast: Partial<Record<Theme, JsxAST | null>>;
};

// About 3–5 KB a formula: a lesson's every formula and more fit.
const cache = new LRU<string, Converted | null>(2500);
const stats = { converted: 0, hits: 0, ms: 0 };

const keyOf = (tex: string, display: boolean) => `${display ? 'D' : 'I'}\u0000${tex}`;

const now = () => globalThis.performance?.now?.() ?? Date.now();

function convert(tex: string, display: boolean): Converted | null {
  const k = keyOf(tex, display);
  const have = cache.get(k);
  if (have !== undefined) {
    stats.hits++;
    return have;
  }
  const t0 = now();
  const { adaptor, doc } = engine();
  let out: Converted | null = null;
  try {
    const raw = adaptor.innerHTML(doc.convert(tex, { display }));
    const open = /<svg[^>]*>/i.exec(raw)?.[0];
    const widthEx = parseFloat(/width="([\d.]+)[a-z]*"/i.exec(open ?? '')?.[1] ?? '0');
    const heightEx = parseFloat(/height="([\d.]+)[a-z]*"/i.exec(open ?? '')?.[1] ?? '0');
    if (open && widthEx > 0 && heightEx > 0) {
      const alignEx = parseFloat(/vertical-align:\s*([-\d.]+)[a-z]*/i.exec(open)?.[1] ?? '0');
      // Strip MathJax's `ex` dimensions and inline style: the drawing fills the
      // box it is given (width and height 100%), exactly, without rounding.
      const cleanedOpen = open
        .replace(/\s*style="[^"]*"/gi, '')
        .replace(/\s*width="[^"]*"/gi, '')
        .replace(/\s*height="[^"]*"/gi, '');
      // MathJax's own data-* attributes (data-c, data-mml-node…) draw nothing; react-native-svg would hand them
      // to the web's DOM as unknown props (dataC, dataMmlNode), so they are dropped, and the drawing gets smaller.
      const xml = (cleanedOpen + raw.slice(open.length)).replace(/\s+data-[\w-]+="[^"]*"/g, '');
      out = { widthEx, heightEx, depthEx: Number.isFinite(alignEx) ? -alignEx : 0, error: /data-mjx-error/.test(raw), xml, ast: {} };
    }
  } catch {
    out = null;
  }
  stats.converted++;
  stats.ms += now() - t0;
  cache.set(k, out);
  return out;
}

function astOf(c: Converted, theme: Theme): JsxAST | null {
  let ast = c.ast[theme];
  if (ast === undefined) {
    const xml = theme === 'dark' ? c.xml.replace(new RegExp(HIGHLIGHT.a.light, 'gi'), HIGHLIGHT.a.dark).replace(new RegExp(HIGHLIGHT.b.light, 'gi'), HIGHLIGHT.b.dark) : c.xml;
    try {
      ast = parse(xml);
    } catch {
      ast = null;
    }
    c.ast[theme] = ast;
  }
  return ast;
}

export type MeasuredTex = {
  ast: JsxAST | null;
  width: number;
  height: number;
  padTop: number;
  padBottom: number;
  error: boolean;
};

/**
 * A formula ready to draw at `fontSize` (dp): its box, and the padding that
 * keeps an inline formula on the line's baseline. Converted once, then from
 * the cache.
 */
export function measureTex(tex: string, display: boolean, fontSize: number, theme: Theme, alignBaseline: boolean): MeasuredTex | null {
  const c = convert(tex, display);
  if (!c) return null;
  const scale = fontSize / 2;
  // Keep inline glyphs (`a`, `m`, `y`, `x^2`) on the surrounding line's
  // baseline: capital letters sit 1.5ex tall with 0 depth (midpoint 0.75ex
  // above baseline), so pad whichever side brings the box's midpoint to 0.75ex.
  const delta = alignBaseline ? Math.max(-1.2, Math.min(1.2, 1.5 - (c.heightEx - 2 * c.depthEx))) : 0;
  return {
    ast: astOf(c, theme),
    width: c.widthEx * scale,
    height: c.heightEx * scale,
    padTop: delta > 0 ? delta * scale : 0,
    padBottom: delta < 0 ? -delta * scale : 0,
    error: c.error,
  };
}

/** The width a formula takes at `fontSize`, without drawing it (to decide whether it fits a line). */
export function texWidth(tex: string, fontSize: number): number {
  const c = convert(tex, false);
  return c ? (c.widthEx * fontSize) / 2 : 0;
}

/** Whether MathJax reads the formula without an error. */
export function texOk(tex: string): boolean {
  const c = convert(tex, false);
  return !!c && !c.error;
}

export type TexJob = { tex: string; display?: boolean };

export function isConverted(job: TexJob): boolean {
  return cache.has(keyOf(job.tex, !!job.display));
}

/**
 * Converts formulas a few at a time, giving the screen back between slices
 * (about 12 ms each), so a step can be prepared while its spinner turns and
 * the next one while the student reads. Resolves when all are in the cache.
 */
export function prewarm(jobs: TexJob[], theme: Theme, slice = 12): Promise<void> {
  const todo = jobs.filter((j) => !isConverted(j));
  if (todo.length === 0) return Promise.resolve();
  let i = 0;
  return new Promise((resolve) => {
    const step = () => {
      const t0 = now();
      while (i < todo.length && now() - t0 < slice) {
        const j = todo[i++]!;
        const c = convert(j.tex, !!j.display);
        if (c) astOf(c, theme);
      }
      if (i < todo.length) setTimeout(step, 0);
      else resolve();
    };
    setTimeout(step, 0);
  });
}

/** How the cache has done so far (for measuring: formulas converted, the time it took, the hits). */
export function texStats() {
  return { ...stats, cached: cache.size };
}
