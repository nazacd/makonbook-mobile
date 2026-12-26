import { AlertCircle, Check, CircleHelp, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { ApiError } from '@/lib/api/client';
import { previewAnswer, type AnswerForm, type FoundationItem, type InputKind, type InputPart, type MarkPart, type MarkResult } from '@/lib/api/foundation';

import { Rich, Tex } from './Math';

// The answer field of the Foundation course (the web's
// components/lesson/AnswerInput.tsx; the curriculum's docs/marking.md,
// sections 2 and 3): one text field per answer part, in the line syntax
// (`(x+3)(x-3)`, `x^2`, `sqrt(5)`, `3/4`, `x>=2`), a row of maths keys chosen
// by the part's kind (and the exercise's letters), the words "No solution",
// "All real numbers" or "Infinitely many" as buttons, a short help line, and
// a live preview under each field of how the server reads it. The phone
// never marks: Check goes to the server. A sign is chosen from three buttons,
// yes or no from two, a multiple choice (`mcq`) answer from its choices; a
// `grid_in` is one number; a `self` part has no field at all (the student
// compares with the answer and says whether they got it).
//
// The phone's own keyboard stays up while the maths keys are pressed (they
// put their text where the caret is and keep the field focused); it has no
// autocorrect, no capitals and no suggestions; Return checks (or goes on).

/** The fields of an exercise; none for an old course without them. */
export const fieldsOf = (it: FoundationItem | undefined): InputPart[] => it?.input?.parts ?? [];
/** An exercise a person marks (a drawing, an explanation): the student compares with the answer. */
export const isSelfItem = (it: FoundationItem | undefined) => {
  const parts = fieldsOf(it);
  return parts.length === 1 && parts[0]!.kind === 'self';
};
/** One empty string per field. */
export const blankParts = (it: FoundationItem | undefined) => fieldsOf(it).map(() => '');
/** Every field has something in it. */
export const filled = (parts: string[]) => parts.length > 0 && parts.every((p) => p.trim() !== '');

type Key = { label: string; text: string; wrap?: [string, string]; name: string };

const K = {
  pow: { label: 'x²', text: '^', name: 'Power' },
  root: { label: '√', text: '√', wrap: ['√(', ')'], name: 'Square root' },
  frac: { label: 'a/b', text: '/', name: 'Fraction bar' },
  open: { label: '(', text: '(', name: 'Open bracket' },
  close: { label: ')', text: ')', name: 'Close bracket' },
  sqOpen: { label: '[', text: '[', name: 'Open square bracket' },
  sqClose: { label: ']', text: ']', name: 'Close square bracket' },
  pm: { label: '±', text: '±', name: 'Plus or minus' },
  le: { label: '≤', text: '≤', name: 'Less than or equal' },
  ge: { label: '≥', text: '≥', name: 'Greater than or equal' },
  lt: { label: '<', text: '<', name: 'Less than' },
  gt: { label: '>', text: '>', name: 'Greater than' },
  ne: { label: '≠', text: '≠', name: 'Not equal' },
  eq: { label: '=', text: '=', name: 'Equals' },
  inf: { label: '∞', text: '∞', name: 'Infinity' },
  cup: { label: '∪', text: ' ∪ ', name: 'Union' },
  semi: { label: ';', text: '; ', name: 'Semicolon, between answers' },
  minus: { label: '−', text: '-', name: 'Minus' },
} satisfies Record<string, Key>;

const KEYS: Record<Exclude<InputKind, 'sign' | 'yesno' | 'self' | 'mcq'>, Key[]> = {
  grid_in: [K.minus, K.frac],
  number: [K.minus, K.frac, K.root, K.pow, K.open, K.close],
  expression: [K.pow, K.root, K.frac, K.open, K.close, K.minus],
  solutions: [K.semi, K.pm, K.root, K.frac, K.pow, K.open, K.close, K.eq],
  interval: [K.open, K.close, K.sqOpen, K.sqClose, K.semi, K.inf, K.cup, K.minus, K.lt, K.gt, K.le, K.ge, K.root, K.frac],
  pairs: [K.open, K.close, K.semi, K.minus, K.frac, K.root],
  values: [K.semi, K.pm, K.minus, K.frac, K.root, K.lt, K.gt, K.le, K.ge, K.ne],
  line: [K.eq, K.minus, K.frac, K.open, K.close, K.pow],
  points: [K.open, K.close, K.semi, K.minus, K.frac, K.root],
};

/** The words a kind takes, typed by a button. */
const WORDS: Partial<Record<InputKind, string[]>> = {
  solutions: ['No solution', 'All real numbers'],
  interval: ['No solution', 'All real numbers'],
  values: ['No solution', 'All real numbers'],
  pairs: ['No solution', 'Infinitely many'],
};

const KIND_HELP: Record<InputKind, string> = {
  number: 'One number, like -3/4, 0.25, 2 1/3 or 2√3.',
  expression: 'Type it as you write it, like (x+3)(x-3) or x^2 - 9.',
  solutions: 'Separate the roots with ; like 2; -3',
  interval: 'An interval like (2; ∞) or [-1; 3), or an inequality like x > 2.',
  pairs: 'Each pair in brackets, like (1; 2). Separate pairs with ;',
  values: 'Separate the values with ; like -2; 3',
  line: 'An equation in x and y, like y = 2x + 3.',
  points: 'Name each point, like A(1; 4), B(-5; 3).',
  sign: 'Choose <, > or =.',
  yesno: 'Choose yes or no.',
  self: '',
  mcq: 'Choose one answer.',
  grid_in: 'One number, like 12, 3.5 or 7/2.',
};

const FORM_HELP: Partial<Record<AnswerForm, string>> = {
  value: 'Give one number in simplest form.',
  expand: 'Open all the brackets.',
  factor: 'Write it as a product.',
  reduce: 'Reduce the fraction fully.',
  simplify: 'Make it as short as you can.',
};

/** The help line of a field: what the exercise asks for, then how to type it. */
export function helpOf(kind: InputKind, form: AnswerForm | undefined, first: boolean): string {
  return [first && form ? FORM_HELP[form] : undefined, KIND_HELP[kind]].filter(Boolean).join(' ');
}

/**
 * The fields of one exercise. `value` holds one string per part; Return in a
 * field calls onEnter (Check, or the next exercise in a test).
 */
export function AnswerInput({
  parts,
  form,
  value,
  onChange,
  onEnter,
  disabled = false,
  name = 'Your answer',
  autoFocus = false,
  paper = false,
  choices,
  help,
  max = 200,
}: {
  parts: InputPart[];
  form?: AnswerForm;
  value: string[];
  onChange: (value: string[]) => void;
  onEnter?: () => void;
  disabled?: boolean;
  /** What the fields are called for screen readers ("Your answer to exercise 3"). */
  name?: string;
  autoFocus?: boolean;
  /** On a test screen's paper (its colours, a fixed text size). */
  paper?: boolean;
  /** A multiple choice exercise's options (its `choices`). */
  choices?: Choice[];
  /** In place of the kind's own help line (a homework of a teacher's own). */
  help?: string;
  /** The most characters. */
  max?: number;
}) {
  const set = (i: number, v: string) => onChange(parts.map((_, k) => (k === i ? v : (value[k] ?? ''))));
  return (
    <View style={{ gap: 14 }}>
      {parts.map((p, i) =>
        p.kind === 'self' ? null : (
          <Field key={i} own={help} max={max} part={p} choices={choices} first={i === 0} form={form} value={value[i] ?? ''} onChange={(v) => set(i, v)} onEnter={onEnter} disabled={disabled} name={parts.length > 1 ? `${name}, ${p.label ?? `part ${i + 1}`}` : name} showLabel={parts.length > 1} autoFocus={autoFocus && i === 0} paper={paper} />
        ),
      )}
    </View>
  );
}

type Choice = NonNullable<FoundationItem['choices']>[number];

function Field({ own, max, part, choices, first, form, value, onChange, onEnter, disabled, name, showLabel, autoFocus, paper }: { own?: string; max: number; part: InputPart; choices?: Choice[]; first: boolean; form?: AnswerForm; value: string; onChange: (v: string) => void; onEnter?: () => void; disabled: boolean; name: string; showLabel: boolean; autoFocus: boolean; paper: boolean }) {
  const colors = useColors();
  const ref = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  // Where the caret is (kept from the field), and where a key just put it (given back to the field once).
  const [sel, setSel] = useState({ start: value.length, end: value.length });
  const [forced, setForced] = useState<{ start: number; end: number } | null>(null);
  const help = own ?? helpOf(part.kind, form, first);
  const label = showLabel ? (part.label ?? 'Answer') : null;
  const scale = paper ? { allowFontScaling: false } : {};

  if (part.kind === 'mcq') {
    // One letter, chosen from the choices (each with its text); a second tap takes it back.
    return (
      <View style={{ gap: 6 }}>
        <View accessibilityRole="radiogroup" accessibilityLabel={name} style={{ gap: 8 }}>
          {(choices ?? []).map((c) => {
            const on = value.trim().toUpperCase() === c.letter.toUpperCase();
            return (
              <Pressable
                key={c.letter}
                disabled={disabled}
                onPress={() => onChange(on ? '' : c.letter)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled }}
                style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: on ? 2 : 1.5, borderColor: on ? colors.primary : colors.lineStrong, backgroundColor: on ? colors.accentTint : pressed ? colors.surface2 : colors.surface, opacity: disabled ? 0.6 : 1 })}>
                <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : colors.surface2 }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: on ? '#ffffff' : colors.ink }} {...scale}>
                    {c.letter}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Rich text={c.text} color={colors.ink} />
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="footnote" style={{ color: colors.ink3 }} {...scale}>
          {help}
        </Text>
      </View>
    );
  }

  if (part.kind === 'sign' || part.kind === 'yesno') {
    const options: [string, string][] =
      part.kind === 'sign'
        ? [
            ['<', '<'],
            ['>', '>'],
            ['=', '='],
          ]
        : [
            ['yes', 'Yes'],
            ['no', 'No'],
          ];
    return (
      <View style={{ gap: 6 }}>
        {label && (
          <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }} {...scale}>
            {label}
          </Text>
        )}
        <View accessibilityRole="radiogroup" accessibilityLabel={name} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {options.map(([v, text]) => {
            const on = value === v;
            const word = v === '<' ? 'Less than' : v === '>' ? 'Greater than' : v === '=' ? 'Equal' : text;
            return (
              <Pressable
                key={v}
                disabled={disabled}
                onPress={() => onChange(on ? '' : v)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled }}
                accessibilityLabel={word}
                style={({ pressed }) => ({ height: 48, minWidth: 56, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 2 : 1.5, borderColor: on ? colors.primary : colors.lineStrong, backgroundColor: on ? colors.accentTint : pressed ? colors.surface2 : colors.surface, opacity: disabled ? 0.6 : 1 })}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: on ? colors.accent : colors.ink }} {...scale}>
                  {text}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text variant="footnote" style={{ color: colors.ink3 }} {...scale}>
          {help}
        </Text>
      </View>
    );
  }

  const keys: Key[] = [...(part.kind === 'self' ? [] : KEYS[part.kind]), ...(part.vars ?? []).filter((v) => v.length <= 3).map((v) => ({ label: v, text: v, name: `The letter ${v}` }))];
  const words = WORDS[part.kind] ?? [];

  const insert = (k: Key) => {
    const start = Math.min(sel.start, value.length);
    const end = Math.min(sel.end, value.length);
    const picked = value.slice(start, end);
    const text = k.wrap ? `${k.wrap[0]}${picked}${k.wrap[1]}` : k.text;
    const next = (value.slice(0, start) + text + value.slice(end)).slice(0, max);
    // The caret goes right after the key's text (or inside its brackets).
    const caret = Math.min(next.length, start + (k.wrap ? k.wrap[0].length + picked.length : text.length));
    onChange(next);
    setSel({ start: caret, end: caret });
    setForced({ start: caret, end: caret });
    ref.current?.focus();
  };

  return (
    <View style={{ gap: 6 }}>
      {label && (
        <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }} {...scale}>
          {label}
        </Text>
      )}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => {
          const next = t.slice(0, max);
          // Where the caret is after typing (the end of what changed), in case no selection event follows (the web).
          let pre = 0;
          while (pre < next.length && pre < value.length && next[pre] === value[pre]) pre++;
          let tail = 0;
          while (tail < Math.min(next.length, value.length) - pre && next[next.length - 1 - tail] === value[value.length - 1 - tail]) tail++;
          const caret = Math.max(0, next.length - tail);
          setSel({ start: caret, end: caret });
          onChange(next);
        }}
        selection={forced ?? undefined}
        onSelectionChange={(e) => {
          setSel(e.nativeEvent.selection);
          if (forced) setForced(null);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={() => onEnter?.()}
        submitBehavior="submit"
        returnKeyType="go"
        autoFocus={autoFocus}
        editable={!disabled}
        maxLength={max}
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        importantForAutofill="no"
        textContentType="none"
        // Android: a keyboard without suggestions (they would rewrite "x2" as a word).
        keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
        placeholder="Type your answer"
        placeholderTextColor={colors.ink3}
        selectionColor={paper ? colors.engine : colors.accent}
        accessibilityLabel={name}
        accessibilityHint={help}
        {...scale}
        style={{ height: 52, borderRadius: 12, borderWidth: focused ? 2 : 1.5, borderColor: focused ? (paper ? colors.engine : colors.primary) : colors.lineStrong, backgroundColor: paper ? colors.paper : colors.surface, paddingHorizontal: focused ? 13.5 : 14, fontFamily: fonts.semiBold, fontSize: 18, color: colors.ink, opacity: disabled ? 0.6 : 1 }}
      />
      {!disabled && (
        <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} accessibilityRole="toolbar" accessibilityLabel="Maths keys" contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
          {keys.map((k) => (
            <Pressable
              key={k.name}
              onPress={() => insert(k)}
              accessibilityRole="button"
              accessibilityLabel={k.name}
              // Web: the field keeps the focus (a phone keeps its keyboard up by itself).
              {...(Platform.OS === 'web' ? { onPointerDown: (e: { preventDefault: () => void }) => e.preventDefault() } : {})}
              style={({ pressed }) => ({ height: 40, minWidth: 44, paddingHorizontal: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pressed ? colors.lineStrong : colors.line, backgroundColor: pressed ? colors.surface : colors.surface2 })}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 17, color: colors.ink }} {...scale}>
                {k.label}
              </Text>
            </Pressable>
          ))}
          {words.map((w) => {
            const on = value.trim().toLowerCase() === w.toLowerCase();
            return (
              <Pressable
                key={w}
                onPress={() => onChange(on ? '' : w.toLowerCase())}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={w}
                {...(Platform.OS === 'web' ? { onPointerDown: (e: { preventDefault: () => void }) => e.preventDefault() } : {})}
                style={({ pressed }) => ({ height: 40, paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 1.5 : 1, borderColor: on ? colors.primary : pressed ? colors.lineStrong : colors.line, backgroundColor: on ? colors.accentTint : pressed ? colors.surface : colors.surface2 })}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: on ? colors.accent : colors.ink }} {...scale}>
                  {w}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      <Text variant="footnote" style={{ color: colors.ink3 }} {...scale}>
        {help}
      </Text>
      <Preview kind={part.kind} text={value} enabled={!disabled} />
    </View>
  );
}

// Previews share the server's per-person limit with the checks (60 marks a
// minute that reach the marker): after a 429 they wait out its Retry-After,
// so a Check still goes through. A preview that can't come (too many, the
// marker down, no connection) shows nothing; the answer can still be checked.
let previewsPausedUntil = 0;
const PREVIEW_DELAY_MS = 350;

/** How the server reads the field, a moment after typing stops. */
function Preview({ kind, text, enabled }: { kind: InputKind; text: string; enabled: boolean }) {
  const colors = useColors();
  const [out, setOut] = useState<{ text: string; read?: string; message?: string } | null>(null);
  useEffect(() => {
    if (!enabled || !text.trim()) return;
    let live = true;
    const timer = setTimeout(() => {
      if (Date.now() < previewsPausedUntil) return;
      previewAnswer(kind, text).then(
        (r) => {
          if (live) setOut({ text, read: r.read, message: r.message });
        },
        (e: unknown) => {
          if (e instanceof ApiError && e.status === 429) previewsPausedUntil = Date.now() + (e.retryAfter ?? 60) * 1000;
        },
      );
    }, PREVIEW_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [kind, text, enabled]);
  const shown = text.trim() && out ? out : null;
  const stale = !!shown && shown.text !== text;
  return (
    <View accessibilityLiveRegion="polite" style={{ minHeight: 24, opacity: stale ? 0.5 : 1 }}>
      {shown?.message ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
          <View style={{ marginTop: 1 }}>
            <Icon as={AlertCircle} size={15} color={colors.watch} />
          </View>
          <Text variant="footnote" style={{ flex: 1, color: colors.ink2 }}>
            {shown.message}
          </Text>
        </View>
      ) : shown?.read ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessible accessibilityLabel={`We read: ${shown.read}`}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            We read
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexShrink: 1 }}>
            <Tex tex={shown.read} size={17} />
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const PART_WORD: Record<string, string> = { right: 'right', form: 'not in the asked form', wrong: 'not right', unreadable: 'can’t be read', blank: 'no answer' };

/**
 * What a check said: right; right but not in the asked form (what is asked);
 * wrong (and the tries left); or unreadable (why). Form and unreadable never
 * use a try. A two-part answer says how each part went. Never colour alone:
 * an icon and words with each.
 */
export function MarkNote({ result, marks, parts, mode, triesLeft }: { result: MarkResult | 'blank' | null | undefined; marks: MarkPart[]; parts: InputPart[]; mode: 'try' | 'own' | 'test'; triesLeft?: number }) {
  const colors = useColors();
  if (!result) return null;
  const messages = [...new Set(marks.map((m) => m.message).filter((m): m is string => !!m))];
  const many = parts.length > 1;
  const look = { right: [colors.goodTint, colors.good], form: [colors.watchTint, colors.watch], wrong: [colors.badTint, colors.bad], unreadable: [colors.infoTint, colors.info], blank: [colors.surface2, colors.ink2] }[result];
  const I = result === 'right' ? Check : result === 'wrong' ? X : result === 'blank' ? CircleHelp : AlertCircle;
  let title: string;
  let note: string | null = null;
  switch (result) {
    case 'right':
      title = 'Right!';
      break;
    case 'form':
      title = 'Equal to the answer, but not in the asked form.';
      note = mode !== 'test' ? 'This doesn’t use a try. Change it and check again.' : null;
      break;
    case 'wrong':
      title = 'Not right.';
      note = mode === 'try' ? 'Try again, or open the hint.' : mode === 'own' && triesLeft === 1 ? 'You have one more try.' : null;
      break;
    case 'unreadable':
      title = 'We can’t read this answer.';
      note = mode !== 'test' ? 'This doesn’t use a try. Change it and check again.' : null;
      break;
    default:
      title = 'No answer.';
  }
  return (
    <View accessibilityLiveRegion="polite" accessibilityRole={result === 'right' ? undefined : 'alert'} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: look[0] }}>
      <View style={{ marginTop: 1 }}>
        <Icon as={I} size={18} color={look[1]} strokeWidth={2.6} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
          {title}
        </Text>
        {messages.map((m) => (
          <Text key={m} variant="subhead" style={{ color: colors.ink }}>
            {m}
          </Text>
        ))}
        {many &&
          marks.map((m, i) => (
            <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 }}>
              <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
                {parts[i]?.label ?? `Part ${i + 1}`}:
              </Text>
              {m.read ? <Tex tex={m.read} size={15} /> : null}
              <Text variant="footnote" style={{ color: colors.ink2 }}>
                ({PART_WORD[m.result] ?? m.result})
              </Text>
            </View>
          ))}
        {!many && result === 'wrong' && marks[0]?.read && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 }}>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              Your answer:
            </Text>
            <Tex tex={marks[0].read} size={15} />
          </View>
        )}
        {note && (
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {note}
          </Text>
        )}
      </View>
    </View>
  );
}
