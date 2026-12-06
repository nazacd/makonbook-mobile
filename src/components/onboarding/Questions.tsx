import { BookOpenText, Calculator, Check, Layers, Moon, Search, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, View, type GestureResponderEvent } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import type { Emotion } from '@/components/mascot/Mako';
import { Notice } from '@/components/Notice';
import { CountryFlag } from '@/components/roadmap/Medallion';
import { ScoreStepper } from '@/components/ScoreStepper';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { UniBadge } from '@/components/universities/parts';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { fonts } from '@/design/typography';
import { LEVEL_LABEL } from '@/lib/api/roadmaps';
import { countryName, satRange, useUniversities } from '@/lib/api/universities';
import { useNow } from '@/lib/clock';
import { SAT_DATES } from '@/lib/satDates';
import { formatDate, schoolDate } from '@/lib/schedule';
import { clamp, derive, levelFor, round10, type Draft, type QuestionName } from '@/lib/start/draft';
import type { LevelResult, Levels } from '@/lib/start/levels';

import { MakoSays } from './MakoSays';

// The onboarding questions, one a screen (the API's specs 22.3 and 24): asked
// before the account on a new phone (`app/start`), or from Learn by a free
// account that skipped them (`(app)/onboarding`). Each step fills the space it
// is given; the screen around it owns the progress, Back and Continue.

const DAYS = [
  ['mon', 'Mo', 'Monday'],
  ['tue', 'Tu', 'Tuesday'],
  ['wed', 'We', 'Wednesday'],
  ['thu', 'Th', 'Thursday'],
  ['fri', 'Fr', 'Friday'],
  ['sat', 'Sa', 'Saturday'],
  ['sun', 'Su', 'Sunday'],
] as const;
const MINUTES = [
  [15, 'light'],
  [30, 'steady'],
  [45, 'strong'],
  [60, 'all in'],
] as const;

/** "1 h 30 min". */
const duration = (min: number) => (min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`);
/** The grade (of Uzbekistan's 11) someone finishing school in `year` is in now; null outside 1–11. */
function gradeNow(year: number, now: number): number | null {
  const d = new Date(now);
  const schoolYearEnds = d.getUTCMonth() >= 8 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
  const grade = 11 - (year - schoolYearEnds);
  return grade >= 1 && grade <= 11 ? grade : null;
}
export const day = (d: string) => `${formatDate(d)} ${d.slice(0, 4)}`;

/** What Mako says over each question; some lines answer what was just chosen. */
function makoLine(name: QuestionName, d: Draft): { line: string; emotion: Emotion } {
  const { goal, currentTotal } = derive(d);
  switch (name) {
    case 'dream':
      return d.dream ? { line: `${d.dream.short_name ?? d.dream.name}. I like where this is going.`, emotion: 'love' } : { line: 'Aim high. I’ll draw the road from here to there.', emotion: 'happy' };
    case 'graduation':
      return { line: 'So I know how much time we have.', emotion: 'thinking' };
    case 'dates':
      return d.dates?.length === 0 ? { line: 'No date yet is fine. We’ll plan for a usual timeline.', emotion: 'happy' } : { line: 'A date makes it real.', emotion: 'greet' };
    case 'current':
      return d.current.kind === 'none' ? { line: 'A clean start. Those are my favourite.', emotion: 'happy' } : { line: 'No judging. Every road starts somewhere.', emotion: 'idle' };
    case 'target':
      return currentTotal != null && goal - currentTotal >= 300 ? { line: `${goal - currentTotal} points up. Big, and very doable.`, emotion: 'surprised' } : { line: 'Now the number we’re going for.', emotion: 'happy' };
    case 'focus':
      return { line: 'One road or two?', emotion: 'thinking' };
    case 'schedule':
      return d.days.length >= 6 ? { line: 'Six days? Keep one for resting. I do.', emotion: 'worried' } : { line: 'Little and often beats one heroic Sunday.', emotion: 'happy' };
  }
}

export function QuestionStep({ name, draft, answer, next }: { name: QuestionName; draft: Draft; answer: (change: Partial<Draft>) => void; /** Go on: for choices that answer the question in one tap. */ next: () => void }) {
  const colors = useColors();
  const now = useNow();
  const mako = makoLine(name, draft);
  const { sections, levelScores, currentTotal, tgt, goal, dreamName, dreamNote, followsDream } = derive(draft);
  const { current, dates, days, minutes, focus, graduation } = draft;

  if (name === 'dream') return <Dream draft={draft} answer={answer} mako={mako} />;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 16 }} keyboardShouldPersistTaps="handled">
      {name === 'graduation' && (
        <>
          <Question title="When do you finish school?" />
          <MakoSays {...mako} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {(['2027', '2028', '2029', '2030', '2031', '2032'] as const).map((y) => {
              const grade = gradeNow(Number(y), now);
              return (
                <Tile
                  key={y}
                  half
                  on={graduation === y}
                  label={`Class of ${y}${grade ? `, grade ${grade} now` : ''}`}
                  onPress={() => {
                    answer({ graduation: y });
                    next();
                  }}>
                  <Text variant="headline" style={{ color: colors.ink }}>
                    Class of {y}
                  </Text>
                  {grade && (
                    <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                      Grade {grade} now
                    </Text>
                  )}
                </Tile>
              );
            })}
            <Tile
              on={graduation === 'graduated'}
              label="I’ve already finished"
              onPress={() => {
                answer({ graduation: 'graduated' });
                next();
              }}>
              <Text variant="headline" style={{ color: colors.ink }}>
                I’ve already finished
              </Text>
            </Tile>
          </View>
        </>
      )}

      {name === 'dates' && (
        <>
          <Question title="When will you sit the SAT?" hint="Pick every date you might sit it." />
          <MakoSays {...mako} />
          <View style={{ gap: 10 }}>
            {/* The days still ahead by the school's calendar, as on the goal sheet (by UTC, yesterday's test stayed until five in the morning). */}
            {SAT_DATES.filter(({ date }) => date >= schoolDate(now)).map(({ date }) => {
              const on = !!dates?.includes(date);
              const weeks = Math.max(0, Math.round((Date.parse(`${date}T00:00:00Z`) - now) / (7 * 86_400_000)));
              return (
                <Tile key={date} on={on} label={day(date)} onPress={() => answer({ dates: on ? (dates ?? []).filter((x) => x !== date) : [...(dates ?? []), date].sort() })}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <View>
                      <Text variant="headline" style={{ color: colors.ink }}>
                        {day(date)}
                      </Text>
                      <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                        in {weeks} {weeks === 1 ? 'week' : 'weeks'}
                      </Text>
                    </View>
                    {on && <Icon as={Check} size={20} color={colors.accent} strokeWidth={2.6} />}
                  </View>
                </Tile>
              );
            })}
            <Tile on={dates?.length === 0} label="I haven’t decided yet" onPress={() => answer({ dates: [] })}>
              <Text variant="headline" style={{ color: colors.ink }}>
                I haven’t decided yet
              </Text>
            </Tile>
          </View>
        </>
      )}

      {name === 'current' && (
        <>
          <Question title="Where are you today?" hint="Your latest SAT or full practice test. A rough guess is fine." />
          <MakoSays {...mako} />
          <SegmentedControl
            accessibilityLabel="Score"
            value={current.kind === 'sections' ? 'sections' : 'total'}
            onChange={(k) => answer({ current: k === 'total' ? { kind: 'total', total: currentTotal ?? 1000 } : { kind: 'sections', math: sections?.math ?? 500, rw: sections?.rw ?? 500 } })}
            options={[
              { value: 'total', label: 'Total' },
              { value: 'sections', label: 'By section' },
            ]}
          />
          {current.kind === 'sections' ? (
            <Panel>
              <ScoreStepper label="Math" value={current.math} onChange={(math) => answer({ current: { ...current, math } })} />
              <Note>{LEVEL_LABEL[levelFor(current.math)]}</Note>
              <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 6 }} />
              <ScoreStepper label="Reading & Writing" value={current.rw} onChange={(rw) => answer({ current: { ...current, rw } })} />
              <Note>{LEVEL_LABEL[levelFor(current.rw)]}</Note>
            </Panel>
          ) : (
            <Panel>
              <ScoreStepper label="Your score today" value={current.kind === 'total' ? current.total : 1000} min={400} max={1600} size={36} onChange={(total) => answer({ current: { kind: 'total', total } })} />
              <Note>Your road starts at {LEVEL_LABEL[levelFor((current.kind === 'total' ? current.total : 1000) / 2)]}</Note>
            </Panel>
          )}
          <Tile
            on={current.kind === 'none'}
            label="I haven’t taken a test yet"
            onPress={() => {
              answer({ current: { kind: 'none' } });
              next();
            }}>
            <Text variant="headline" style={{ color: colors.ink }}>
              I haven’t taken a test yet
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              No problem: the Level Check can place you.
            </Text>
          </Tile>
        </>
      )}

      {name === 'target' && (
        <>
          <Question title="What score are you going for?" hint={followsDream ? `We started from ${dreamName}’s admitted students. Tap a bar, or drag across.` : 'Tap a bar, or drag across. You can change it any time.'} />
          <MakoSays {...mako} />
          <GoalBars from={currentTotal} goal={goal} onChange={(total) => answer({ target: split(total) })} />
          <Panel>
            <ScoreStepper label="Math" value={tgt.math} onChange={(math) => answer({ target: { ...tgt, math } })} />
            <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 6 }} />
            <ScoreStepper label="Reading & Writing" value={tgt.rw} onChange={(rw) => answer({ target: { ...tgt, rw } })} />
          </Panel>
          {dreamNote && <Notice tone="info" message={dreamNote} />}
        </>
      )}

      {name === 'focus' && (
        <>
          <Question title="What will you work on?" hint="Each subject becomes its own road." />
          <MakoSays {...mako} />
          <View style={{ gap: 10 }}>
            <FocusTile on={focus === 'math'} onPress={() => answer({ focus: 'math' })} icon={Calculator} title="Math" sub={levelScores ? `Starts at ${LEVEL_LABEL[levelFor(levelScores.math)]}` : 'Numbers, algebra, data'} />
            <FocusTile on={focus === 'english'} onPress={() => answer({ focus: 'english' })} icon={BookOpenText} title="Reading & Writing" sub={levelScores ? `Starts at ${LEVEL_LABEL[levelFor(levelScores.rw)]}` : 'Grammar, vocabulary, reading'} />
            <FocusTile on={focus === 'both'} onPress={() => answer({ focus: 'both' })} icon={Layers} title="Both" sub="Two roads, side by side" />
          </View>
        </>
      )}

      {name === 'schedule' && (
        <>
          <Question title="When can you study?" hint="Tap the days. The rest are for resting." />
          <MakoSays {...mako} />
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {DAYS.map(([d, short, long]) => {
              const on = days.includes(d);
              const math = isMath(d, days, focus);
              return (
                <Pressable
                  key={d}
                  onPress={() => answer({ days: on ? days.filter((y) => y !== d) : DAYS.map(([x]) => x).filter((x) => x === d || days.includes(x)) })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${long}: ${on ? `${minutes} minutes of ${math ? 'Math' : 'Reading and Writing'}` : 'rest'}`}
                  style={{ flex: 1, height: 92, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : 'transparent' }}>
                  <Icon as={on ? (math ? Calculator : BookOpenText) : Moon} size={16} color={on ? colors.accent : colors.ink3} />
                  <Text variant="footnote" weight="bold" style={{ color: colors.ink, opacity: on ? 1 : 0, fontVariant: ['tabular-nums'] }}>
                    {minutes}′
                  </Text>
                  <Text variant="caption" style={{ color: on ? colors.ink : colors.ink3 }}>
                    {short}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text variant="micro" style={{ color: colors.ink3, marginTop: 4 }}>
            Each sitting
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {MINUTES.map(([m, label]) => (
              <Pressable
                key={m}
                onPress={() => answer({ minutes: m })}
                accessibilityRole="button"
                accessibilityState={{ selected: minutes === m }}
                accessibilityLabel={`${m} minutes, ${label}`}
                style={{ flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: minutes === m ? 2 : 1, borderColor: minutes === m ? colors.accent : colors.line, backgroundColor: minutes === m ? colors.accentTint : 'transparent' }}>
                <Text variant="headline" style={{ color: colors.ink }}>
                  {m} min
                </Text>
                <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', borderRadius: 14, backgroundColor: colors.surface2, paddingVertical: 12 }}>
            {[
              [String(days.length), days.length === 1 ? 'study day' : 'study days'],
              [duration(days.length * minutes), 'a week'],
              [String(7 - days.length), 7 - days.length === 1 ? 'day to rest' : 'days to rest'],
            ].map(([value, label]) => (
              <View key={label} style={{ flex: 1, alignItems: 'center' }}>
                <Text variant="title3" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {value}
                </Text>
                <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
          {days.length > 0 && (
            <Panel>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6, paddingBottom: 2 }}>
                <Text variant="micro" style={{ color: colors.ink3 }}>
                  Your first week
                </Text>
                <Text variant="caption" style={{ color: colors.ink2 }}>
                  {days.length} {days.length === 1 ? 'sitting' : 'sittings'} · {duration(days.length * minutes)}
                </Text>
              </View>
              {DAYS.filter(([d]) => days.includes(d))
                .slice(0, 3)
                .map(([d, , long]) => {
                  const math = isMath(d, days, focus);
                  return (
                    <View key={d} accessible accessibilityLabel={`${long}: ${math ? 'Math' : 'Reading and Writing'}, ${minutes} minutes`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                      <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: math ? colors.mathTint : colors.englishTint }}>
                        <Icon as={math ? Calculator : BookOpenText} size={18} color={math ? colors.math : colors.english} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                          {long}
                        </Text>
                        <Text variant="callout" weight="bold" style={{ color: colors.ink }}>
                          {math ? 'Math' : 'Reading & Writing'}
                        </Text>
                      </View>
                      <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                        {minutes} min
                      </Text>
                    </View>
                  );
                })}
              {days.length > 3 && (
                <Text variant="footnote" style={{ color: colors.ink2, paddingBottom: 6 }}>
                  and {days.length - 3} more this week
                </Text>
              )}
            </Panel>
          )}
        </>
      )}
    </ScrollView>
  );
}

/** A total split evenly between the sections, each within 200–800. */
const split = (total: number) => {
  const math = clamp(round10(total / 2), 200, 800);
  return { math, rw: clamp(total - math, 200, 800) };
};

/** Which subject a study day gets: the one in focus, or the two in turn. */
function isMath(d: string, days: readonly string[], focus: Draft['focus']) {
  const nth = DAYS.filter(([x]) => days.includes(x)).findIndex(([x]) => x === d);
  return focus === 'math' || (focus !== 'english' && nth % 2 === 0);
}

// The dream university has a list of its own: the universities scroll, the question and the search stay.
function Dream({ draft, answer, mako }: { draft: Draft; answer: (change: Partial<Draft>) => void; mako: { line: string; emotion: Emotion } }) {
  const colors = useColors();
  const universities = useUniversities();
  const [query, setQuery] = useState('');
  const dream = draft.dream;
  const list = universities.data ?? [];
  const q = query.trim().toLowerCase();
  const found = q ? list.filter((u) => u.name.toLowerCase().includes(q) || (u.short_name ?? '').toLowerCase().includes(q) || countryName(u.country).toLowerCase().includes(q) || (u.city ?? '').toLowerCase().includes(q)) : list;
  return (
    <View style={{ flex: 1, paddingHorizontal: 16, gap: 12 }}>
      <Question title="What is your dream university?" hint="The top of your road. You can change it any time, or leave it for later." />
      <MakoSays {...mako} />
      {dream ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentTint, padding: 12 }}>
          <UniBadge id={dream.id} name={dream.name} logo={dream.logo_url} size={44} dream />
          <View style={{ flex: 1 }}>
            <Text variant="headline" style={{ color: colors.ink }}>
              {dream.name}
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {[dream.city, countryName(dream.country)].filter(Boolean).join(', ')}
            </Text>
          </View>
          <Button label="Change" variant="plain" onPress={() => answer({ dream: null })} />
        </View>
      ) : (
        <>
          <TextField label="Search by name, city or country" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} returnKeyType="search" on="bg" />
          {universities.isPending ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
          ) : universities.isError ? (
            <Notice tone="warning" message="The list of universities didn’t load. You can choose your dream later." />
          ) : (
            <FlatList
              data={found}
              keyExtractor={(u) => u.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 16 }}
              ListEmptyComponent={
                <View style={{ alignItems: 'center', gap: 8, paddingTop: 32 }}>
                  <Icon as={Search} size={24} color={colors.ink3} />
                  <Text variant="subhead" style={{ color: colors.ink2 }}>
                    No university matches “{query.trim()}”.
                  </Text>
                </View>
              }
              renderItem={({ item: u }) => {
                const r = satRange(u.sat);
                return (
                  <Tappable
                    // The target follows the dream until it is changed by hand.
                    onPress={() => answer({ dream: u, target: null })}
                    radius={12}
                    surfaceStyle={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${u.name}, ${countryName(u.country)}${r ? `, SAT ${r.p25} to ${r.p75}` : ''}`}>
                    {/* Its own logo (or its letters on a coin); the flag stays, small, beside the place. */}
                    <UniBadge id={u.id} name={u.name} logo={u.logo_url} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text variant="callout" weight="semiBold" numberOfLines={1} style={{ color: colors.ink }}>
                        {u.name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <CountryFlag code={u.country} size={14} />
                        <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink2, flex: 1 }}>
                          {[u.city, countryName(u.country), r && `SAT ${r.p25}–${r.p75}`].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                    </View>
                  </Tappable>
                );
              }}
            />
          )}
        </>
      )}
    </View>
  );
}

// The goal as a row of rising bars from today's score to 1600: tap one, or
// drag across. The bars past the goal are outlines; the goal's carries how far
// it is from today.
function GoalBars({ from, goal, onChange }: { from: number | null; goal: number; onChange: (total: number) => void }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const lo = clamp(Math.floor((from ?? 800) / 50) * 50, 400, 1500);
  const step = (1600 - lo) / 50 > 16 ? 100 : 50;
  const count = Math.floor((1600 - lo) / step) + 1;
  const first = 1600 - (count - 1) * step; // the bars end on 1600 exactly
  const at = clamp(Math.round((goal - first) / step), 0, count - 1);
  const choose = (e: GestureResponderEvent) => {
    if (!width) return;
    const i = clamp(Math.floor((e.nativeEvent.locationX / width) * count), 0, count - 1);
    const total = first + i * step;
    if (total !== goal) {
      haptics.selection();
      onChange(total);
    }
  };
  const HEIGHT = 150;
  return (
    <View style={{ gap: 8 }}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Goal score"
        accessibilityValue={{ min: first, max: 1600, now: goal, text: from != null && goal > from ? `${goal}, ${goal - from} above today` : String(goal) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(clamp(goal + (e.nativeEvent.actionName === 'increment' ? step : -step), first, 1600))}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={choose}
        onResponderMove={choose}
        style={{ height: HEIGHT + 30, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        {Array.from({ length: count }, (_, i) => {
          const h = Math.round(HEIGHT * (0.28 + (0.72 * i) / Math.max(1, count - 1)));
          const on = i <= at;
          return (
            <View key={i} pointerEvents="none" style={{ flex: 1, alignItems: 'center' }}>
              {i === at && from != null && goal > from && (
                // Wider than its bar: centred over it, and kept inside the row at the ends.
                <View style={{ position: 'absolute', bottom: h + 6, width: 84, alignItems: i < 2 ? 'flex-start' : i > count - 3 ? 'flex-end' : 'center', left: i < 2 ? 0 : undefined, right: i > count - 3 ? 0 : undefined }}>
                  <View style={{ borderRadius: 999, backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Text variant="caption" weight="bold" style={{ color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
                      +{goal - from}
                    </Text>
                  </View>
                </View>
              )}
              <View
                style={{
                  width: '100%',
                  height: h,
                  borderRadius: 8,
                  backgroundColor: on ? colors.primary : 'transparent',
                  opacity: on ? (i === at ? 1 : 0.35 + (0.45 * i) / Math.max(1, count - 1)) : 1,
                  borderWidth: on ? 0 : 1.5,
                  borderStyle: 'dashed',
                  borderColor: colors.lineStrong,
                }}
              />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            {from != null ? 'Today' : 'From'}
          </Text>
          <Text variant="title3" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {from ?? first}
          </Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text variant="micro" style={{ color: colors.accent }}>
            Your goal
          </Text>
          <Text maxFontSizeMultiplier={1.2} accessibilityLiveRegion="polite" style={{ fontFamily: fonts.extraBold, fontSize: 40, lineHeight: 46, letterSpacing: -1.2, color: colors.ink, fontVariant: ['tabular-nums'] }}>
            {goal}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="micro" style={{ color: colors.ink3 }}>
            Max
          </Text>
          <Text variant="title3" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            1600
          </Text>
        </View>
      </View>
    </View>
  );
}

/** What the answers add up to, before the roadmap is built. */
export function DraftSummary({ draft, placed }: { draft: Draft; /** What the Level Check said, for the subjects taken: it comes before the score. */ placed?: Levels }) {
  const { levelScores, currentTotal, goal } = derive(draft);
  const { dream, dates, days, minutes, focus } = draft;
  const level = (score: number | null, checked?: LevelResult) => (checked ? `${LEVEL_LABEL[checked.level]} · Level Check ${checked.score}` : LEVEL_LABEL[levelFor(score)]);
  return (
    <Panel>
      {dream && <Summary label="Dream university" value={dream.name} />}
      <Summary label="Goal score" value={String(goal)} />
      <Summary label="Current score" value={currentTotal != null ? String(currentTotal) : 'Not yet'} />
      <Summary label="Test date" value={dates && dates.length ? dates.map(day).join(', ') : 'Not decided'} />
      <Summary label="Weekly plan" value={`${days.length} × ${minutes} min`} last={!focus} />
      {focus && focus !== 'english' && <Summary label="Math roadmap" value={level(levelScores?.math ?? null, placed?.math)} last={focus === 'math'} />}
      {focus && focus !== 'math' && <Summary label="English roadmap" value={level(levelScores?.rw ?? null, placed?.english)} last />}
    </Panel>
  );
}

export function Question({ title, hint }: { title: string; hint?: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4, paddingTop: 8 }}>
      <Text variant="title" accessibilityRole="header" style={{ color: colors.title }}>
        {title}
      </Text>
      {hint && (
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          {hint}
        </Text>
      )}
    </View>
  );
}

/** A choice: outlined, filled with the accent's tint when it is the one chosen. */
export function Tile({ on, onPress, label, half = false, children }: { on: boolean; onPress: () => void; label: string; /** Two to a row. */ half?: boolean; children: ReactNode }) {
  const colors = useColors();
  return (
    <Tappable
      onPress={onPress}
      radius={16}
      style={half ? { width: '48%', flexGrow: 1 } : { width: '100%' }}
      surfaceStyle={{ minHeight: 60, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : 'transparent' }}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}>
      {children}
    </Tappable>
  );
}

/** A choice with an icon tile, a title and a line under it. */
export function FocusTile({ on, onPress, icon, title, sub }: { on: boolean; onPress: () => void; icon: LucideIcon; title: string; sub: string }) {
  const colors = useColors();
  return (
    <Tile on={on} onPress={onPress} label={`${title}. ${sub}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : colors.surface2 }}>
          <Icon as={icon} size={20} color={on ? colors.onPrimary : colors.ink2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {title}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {sub}
          </Text>
        </View>
        {on && <Icon as={Check} size={20} color={colors.accent} strokeWidth={2.6} />}
      </View>
    </Tile>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 8 }}>{children}</View>;
}

function Note({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <Text variant="footnote" weight="semiBold" style={{ color: colors.teal, textAlign: 'right', paddingBottom: 6 }}>
      {children}
    </Text>
  );
}

function Summary({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.lineSoft }}>
      <Text variant="footnote" style={{ color: colors.ink2 }}>
        {label}
      </Text>
      <Text variant="callout" weight="semiBold" style={{ flex: 1, textAlign: 'right', color: colors.ink }}>
        {value}
      </Text>
    </View>
  );
}
