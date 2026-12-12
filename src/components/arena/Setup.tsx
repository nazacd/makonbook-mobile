import AsyncStorage from '@react-native-async-storage/async-storage';
import { Check, ChevronDown, Minus, Plus, Target } from 'lucide-react-native';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useArenaTopics, type PlayInput, type Subject } from '@/lib/api/arena';

import { ArBtn, AText, Label, Mono, Seg } from './parts';
import { ArSheet } from './sheet';
import { useArena } from './theme';

// What several Arena screens share about choosing a match (the web's
// screens/arena/Lobby and Setup): the choices the lobby remembers, the topic
// picker, and a match's settings as a sheet (to play a bot, open a room,
// challenge a player).

// --- The lobby's choices, kept on the phone ---

export type Prefs = { subject: Subject; ranked: boolean; bots: boolean; bestOf: 1 | 3; topics: string[] };
const PREFS_KEY = '@makonbook/arena/lobby';
const DEFAULT: Prefs = { subject: 'math', ranked: true, bots: true, bestOf: 1, topics: [] };

let prefs: Prefs = DEFAULT;
let asked = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!asked) {
    asked = true;
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        if (!raw) return;
        prefs = { ...DEFAULT, ...(JSON.parse(raw) as Partial<Prefs>) };
        listeners.forEach((l) => l());
      })
      .catch(() => {});
  }
  return () => {
    listeners.delete(listener);
  };
}
function savePrefs(p: Partial<Prefs>): void {
  prefs = { ...prefs, ...p };
  listeners.forEach((l) => l());
  AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs)).catch(() => {});
}

/** The subject, ranked or not, bots, one game or three, the topics: one set for every Arena screen, remembered on this phone. */
export function usePrefs(): [Prefs, (p: Partial<Prefs>) => void] {
  return [useSyncExternalStore(subscribe, () => prefs), savePrefs];
}

// --- Topics ---

/** The topics (skills) to draw from, by domain; none chosen: the whole subject. */
export function Topics({ subject, chosen, onChange }: { subject: Subject; chosen: string[]; onChange: (t: string[]) => void }) {
  const { c } = useArena();
  const [open, setOpen] = useState(false);
  const topics = useArenaTopics(subject, open || chosen.length > 0);
  const domains = new Map<string, { skill: string; questions: number }[]>();
  for (const t of topics.data ?? []) domains.set(t.domain, [...(domains.get(t.domain) ?? []), { skill: t.skill, questions: t.questions }]);
  const toggle = (skill: string) => onChange(chosen.includes(skill) ? chosen.filter((s) => s !== skill) : [...chosen, skill]);
  const toggleDomain = (skills: string[]) => {
    const all = skills.every((s) => chosen.includes(s));
    onChange(all ? chosen.filter((s) => !skills.includes(s)) : [...new Set([...chosen, ...skills])]);
  };
  const said = chosen.length === 0 ? 'All topics' : chosen.length === 1 ? chosen[0]! : `${chosen.length} topics`;
  return (
    <View style={{ marginTop: 12, borderRadius: 6, borderWidth: 1, borderColor: c.line }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Topics: ${said}`} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
        <Target size={15} strokeWidth={1.75} color={c.soft} />
        <AText weight="semiBold">Topics</AText>
        <AText soft numberOfLines={1} style={{ flex: 1 }}>
          {said}
        </AText>
        <ChevronDown size={16} color={c.soft} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
      </Pressable>
      {open && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingHorizontal: 12, paddingVertical: 8 }}>
          {topics.isPending ? (
            <AText soft size={13} style={{ paddingVertical: 12 }}>
              Loading…
            </AText>
          ) : topics.isError ? (
            <AText size={13} color={c.red} style={{ paddingVertical: 12 }}>
              Couldn’t load the topics.
            </AText>
          ) : (
            [...domains].map(([domain, skills]) => {
              const all = skills.every((s) => chosen.includes(s.skill));
              return (
                <View key={domain} style={{ paddingVertical: 4 }}>
                  <Pressable onPress={() => toggleDomain(skills.map((s) => s.skill))} accessibilityRole="button" accessibilityLabel={`${domain}: ${all ? 'clear all' : 'choose all'}`} hitSlop={4} style={{ minHeight: 36, justifyContent: 'center' }}>
                    <Label>{domain}</Label>
                  </Pressable>
                  {skills.map((s) => {
                    const on = chosen.includes(s.skill);
                    return (
                      <Pressable key={s.skill} onPress={() => toggle(s.skill)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${s.skill}, ${s.questions} questions`} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: on ? c.brandFill : c.soft, backgroundColor: on ? c.brandFill : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on && <Check size={14} strokeWidth={3} color={c.white} />}</View>
                        <AText style={{ flex: 1 }}>{s.skill}</AText>
                        <Mono size={12} color={c.soft}>
                          {s.questions}
                        </Mono>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 }}>
            <AText soft size={12}>
              {chosen.length === 0 ? 'Questions from the whole subject.' : `${chosen.length} chosen.`}
            </AText>
            {chosen.length > 0 && (
              <Pressable onPress={() => onChange([])} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear the topics">
                <AText size={12} weight="bold" color={c.brand}>
                  Clear
                </AText>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

// --- A match's settings ---

type FormatChoice = 'bullet' | 'blitz' | 'rapid' | 'custom';
const TILES: { value: FormatChoice; name: string; time: string }[] = [
  { value: 'bullet', name: 'Bullet', time: '0:30' },
  { value: 'blitz', name: 'Blitz', time: '1:00' },
  { value: 'rapid', name: 'Rapid', time: '2:00' },
  { value: 'custom', name: 'Custom', time: 'set' },
];

/**
 * A match's settings, as a sheet: subject, topics, format (custom: how many
 * questions and how long each), one game or a best of three. Used to play a
 * bot, to open a room and to challenge a player. `children` go under the
 * settings (who is challenged, a room's visibility).
 */
export function MatchSetup({ title, action, busy, error, onClose, onStart, children }: { title: string; action: string; busy: boolean; error?: string | null; onClose: () => void; onStart: (input: PlayInput) => void; children?: ReactNode }) {
  const { c } = useArena();
  const [saved, setPrefs] = usePrefs();
  const [subject, setSubject] = useState<Subject>(saved.subject);
  const [format, setFormat] = useState<FormatChoice>('blitz');
  const [questions, setQuestions] = useState(5);
  const [seconds, setSeconds] = useState(60);
  const [bestOf, setBestOf] = useState<1 | 3>(saved.bestOf);
  const [topics, setTopics] = useState<string[]>(saved.topics);
  const start = () => {
    setPrefs({ subject, bestOf, topics });
    onStart({ subject, format, best_of: bestOf, topics, ...(format === 'custom' ? { questions, seconds } : {}) });
  };
  return (
    <ArSheet title={title} onClose={onClose} footer={<ArBtn solid label={busy ? 'Starting' : action} busy={busy} onPress={start} />}>
      <Seg
        label="Subject"
        value={subject}
        onChange={(s) => {
          setSubject(s);
          setTopics([]);
        }}
        options={[
          { value: 'math', label: 'Math' },
          { value: 'english', label: 'English' },
        ]}
      />
      <Topics subject={subject} chosen={topics} onChange={setTopics} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Format" style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {TILES.map((t) => {
          const on = format === t.value;
          return (
            <Pressable key={t.value} onPress={() => setFormat(t.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${t.name}, ${t.time === 'set' ? 'you set it' : `${t.time} a question`}`} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1, borderColor: on ? c.brand : c.line, backgroundColor: on ? c.brandPale : 'transparent' }}>
              <AText size={13} weight="semiBold">
                {t.name}
              </AText>
              <Mono size={12} color={c.soft}>
                {t.time}
              </Mono>
            </Pressable>
          );
        })}
      </View>
      {format === 'custom' && (
        <View style={{ gap: 8, marginTop: 12 }}>
          <Stepper label="Questions" value={questions} min={1} max={15} step={1} onChange={setQuestions} />
          <Stepper label="Seconds a question" value={seconds} min={10} max={300} step={10} onChange={setSeconds} />
        </View>
      )}
      <Seg
        small
        label="Games"
        style={{ marginTop: 12 }}
        value={bestOf}
        onChange={setBestOf}
        options={[
          { value: 1, label: '1 game' },
          { value: 3, label: 'Best of 3' },
        ]}
      />
      {children}
      {!!error && (
        <AText size={13} color={c.red} style={{ marginTop: 12 }}>
          {error}
        </AText>
      )}
    </ArSheet>
  );
}

/** A number chosen by steps: fewer, the figure, more. */
export function Stepper({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void }) {
  const { c } = useArena();
  const side = (I: typeof Plus, to: number, say: string) => {
    const off = to < min || to > max;
    return (
      <Pressable onPress={() => onChange(to)} disabled={off} accessibilityRole="button" accessibilityLabel={`${say} ${label.toLowerCase()}`} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surface2 : 'transparent', opacity: off ? 0.35 : 1 })}>
        <I size={16} strokeWidth={2} color={c.ink} />
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <AText soft size={13} weight="semiBold" style={{ flex: 1 }}>
        {label}
      </AText>
      <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }} style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 6, borderWidth: 1, borderColor: c.line }}>
        {side(Minus, value - step, 'Fewer')}
        <Mono size={15} style={{ minWidth: 44, textAlign: 'center' }}>
          {value}
        </Mono>
        {side(Plus, value + step, 'More')}
      </View>
    </View>
  );
}
