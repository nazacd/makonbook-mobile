// The Foundation lessons' text (the curriculum's docs/lesson-format.md): plain
// English with maths in \( \) and \[ \] and **bold**, nothing else. The web's
// lib/lesson/tex.ts without its KaTeX part (here every formula is MathJax's:
// lib/tex/engine), keep the two in step.

/**
 * A chain `A = B = C` as `['A', '= B', '= C']`, so a narrow screen can wrap
 * it before each `=` (only at signs outside braces). A line that joins
 * relations with `\text{ or }` / `\text{ and }` wraps before those words
 * instead, keeping each pair whole; a `\begin…` block stays one piece.
 * Ported from the curriculum's tools/build_preview.py (split_chain).
 */
export function splitChain(tex: string): string[] {
  if (tex.includes('\\begin')) return [tex];
  for (const word of ['or', 'and']) {
    const pieces = tex
      .split(new RegExp(`(?=\\\\text\\{\\s*${word}\\s*\\})`))
      .map((p) => p.trim())
      .filter(Boolean);
    if (pieces.length > 1) return pieces;
  }
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  let i = 0;
  while (i < tex.length) {
    const m = /^\\([a-zA-Z]+|.)/.exec(tex.slice(i));
    if (m) {
      // A command: copied whole.
      cur += m[0];
      i += m[0].length;
      continue;
    }
    const c = tex[i]!;
    depth += (c === '{' ? 1 : 0) - (c === '}' ? 1 : 0);
    if (c === '=' && depth === 0 && cur.trim()) {
      parts.push(cur.trim());
      cur = '=';
    } else cur += c;
    i++;
  }
  return [...parts, cur.trim()];
}

/** Text with `\( \)` and `\[ \]` maths and `**bold**`, as pieces in order. */
export type Piece = { kind: 'text'; text: string; bold: boolean } | { kind: 'math'; tex: string; display: boolean; bold: boolean; tail: string };

const SEGMENT = /(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\*\*)/;

export function pieces(src: string): Piece[] {
  const out: Piece[] = [];
  let bold = false;
  src.split(SEGMENT).forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 0) {
      // Text. Punctuation right after an inline formula stays on its line (below).
      const last = out[out.length - 1];
      const m = /^[.,;:!?)]+/.exec(part);
      if (last?.kind === 'math' && !last.display && m) {
        last.tail = m[0];
        part = part.slice(m[0].length);
        if (!part) return;
      }
      out.push({ kind: 'text', text: part, bold });
    } else if (part === '**') bold = !bold;
    else out.push({ kind: 'math', tex: part.slice(2, -2).trim(), display: part.startsWith('\\['), bold, tail: '' });
  });
  return out;
}

/** A paragraph that is one displayed formula `\[ … \]`. */
export function displayOnly(src: string): string | null {
  const m = /^\\\[([\s\S]*)\\\]$/.exec(src.trim());
  return m && !m[1]!.includes('\\]') ? m[1]!.trim() : null;
}

/** A worked line's `math`, one `\( … \)`: its TeX, or null when it is text. */
export function inlineOnly(src: string): string | null {
  const m = /^\\\(([\s\S]*)\\\)$/.exec(src.trim());
  return m && !m[1]!.includes('\\)') ? m[1]!.trim() : null;
}

const SAID: [RegExp, string][] = [
  [/\\(?:hla|hlb|text|mathrm|mathbf|textbf|boxed)\s*\{([^{}]*)\}/g, '$1'],
  [/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1 over $2'],
  [/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, 'root $1 of $2'],
  [/\\sqrt\s*\{([^{}]*)\}/g, 'square root of $1'],
  [/\^\s*\{?2\}?/g, ' squared'],
  [/\^\s*\{?3\}?/g, ' cubed'],
  [/\^\s*\{([^{}]*)\}/g, ' to the power $1'],
  [/\^\s*(\w)/g, ' to the power $1'],
  [/\\(?:cdot|times)/g, ' times '],
  [/\\div/g, ' divided by '],
  [/\\pm/g, ' plus or minus '],
  [/\\le(?:q)?\b/g, ' less than or equal to '],
  [/\\ge(?:q)?\b/g, ' greater than or equal to '],
  [/\\ne(?:q)?\b/g, ' not equal to '],
  [/\\infty/g, 'infinity'],
  [/\\cup/g, ' union '],
  [/\\in\b/g, ' in '],
  [/\\varnothing|\\emptyset/g, 'the empty set'],
  [/\\(?:left|right|displaystyle|quad|qquad|,|;|!|\s)/g, ' '],
  [/\\begin\{\w+\}|\\end\{\w+\}|\\\\|&/g, ', '],
  [/\\([A-Za-z]+)/g, '$1'],
  [/[{}]/g, ''],
  [/</g, ' less than '],
  [/>/g, ' greater than '],
  [/=/g, ' equals '],
  [/(\w)\s*-\s*(\w)/g, '$1 minus $2'],
  [/-/g, ' minus '],
  [/\+/g, ' plus '],
];

/** A formula as a screen reader may say it: "3 x plus 6", "x squared minus 9". Plain, not perfect. */
export function speakTex(tex: string): string {
  let s = tex;
  // Inner commands first: a fraction inside a root, and so on.
  for (let pass = 0; pass < 3; pass++) for (const [re, to] of SAID.slice(0, 4)) s = s.replace(re, to);
  for (const [re, to] of SAID) s = s.replace(re, to);
  return s.replace(/\s+/g, ' ').trim();
}
