import { router } from 'expo-router';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Flag as FlagIcon, Lock, Repeat2, Target, Trophy } from 'lucide-react-native';
import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { CountryFlag, Medallion } from '@/components/roadmap/Medallion';
import { Text } from '@/components/Text';
import { fonts } from '@/design/typography';
import { useGoals } from '@/lib/api/learning';
import { GOAL, GROUND, layout, pathBetween, REGION_COLORS, segment, type MapCountry, type NodeState, type Place, type Region } from '@/lib/roadmap/journey';

// The journey map (the web's JourneyMap), shared by the roadmaps
// (roadmap/[id]) and the Foundation course (foundation/index): a night map
// scrolled bottom to top: the start, each country's stops (a university each,
// a unit of the course) along a lit path, a border wall into every next
// country, the goal at the top; the lessons done at the top and Continue at
// the bottom. Done stops are gold, the current one has a halo, later ones are
// locked; a country a free account can't enter has its gate closed. It is the
// same night in both themes: its colours are its own. What a place looks
// like and does is the caller's (`renderPlace`: StopNode, TestNode,
// ExtraNode).

export const NIGHT = '#0d1b33';
export const GOLD = '#f6c343';

export type ContinueTo = {
  university: string;
  logo: string | null;
  country: number;
  title: string;
  subtitle: string;
  /** What a screen reader says for the button: "Continue: Brackets". */
  label: string;
  onPress: () => void;
};

/** The night while the map loads, or why it didn't. */
export function JourneyPending({ error, onRetry, retrying }: { error?: string | null; onRetry?: () => void; retrying?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: NIGHT, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
      {error ? (
        <>
          <View style={{ alignSelf: 'stretch' }}>
            <Notice tone="error" title="Couldn’t open the map" message={error} />
          </View>
          {onRetry && <Button label="Try again" onPress={onRetry} loading={retrying} style={{ alignSelf: 'stretch' }} />}
          <Button label="Back" variant="secondary" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <ActivityIndicator size="large" color={GOLD} accessibilityLabel="Loading" />
      )}
    </View>
  );
}

export function Journey<T>({
  title,
  progress,
  total,
  chips,
  countries,
  currentKey,
  reachedKey,
  complete,
  next,
  renderPlace,
  goals: withGoals = true,
}: {
  title: string;
  /** Lessons done of total; null (a teacher) shows the lessons only. */
  progress: { done: number; total: number } | null;
  total: number;
  /** Under the progress bar: the course's own notes ("Your class is on lesson 7"). */
  chips?: ReactNode;
  countries: MapCountry<T>[];
  /** The current stop's key: it has a halo, the map opens on it, and Continue goes back to it. */
  currentKey: string | null;
  /** Where the lit path ends: the current stop, else the last one done. */
  reachedKey: string | null;
  complete: boolean;
  next: ContinueTo | null;
  renderPlace: (p: Place<T>, current: boolean) => ReactNode;
  /** The student's goals at the top (the dream university, the target); a teacher has none. */
  goals?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width, height: screen } = useWindowDimensions();
  const goals = useGoals(withGoals);
  const scroller = useRef<ScrollView>(null);
  const [top, setTop] = useState<number | null>(null);
  // Where the map opens is also scrolled to once the canvas is there (`contentOffset` alone is not honoured on the web).
  const opened = useRef(false);

  const { height, regions, places } = useMemo(() => layout(countries, width), [countries, width]);
  const current = places.find((p) => p.key === currentKey) ?? null;
  const reached = places.find((p) => p.key === reachedKey) ?? null;
  // Opens on the current stop (the start when nothing's begun).
  // Below the canvas: more ground, so the start can scroll clear of the Continue bar.
  const tail = insets.bottom + 84;
  const startAt = Math.max(0, Math.min(height + tail - screen, (reached ? reached.y : height) - screen * 0.6));
  const at = top ?? startAt;

  // The country in the middle of the view, for the header.
  const mid = at + screen / 2;
  const here = regions.find((g) => mid >= g.top && mid < g.bottom) ?? (mid >= (regions[0]?.bottom ?? 0) ? regions[0] : regions[regions.length - 1]);
  const currentVisible = current ? current.y > at + 120 && current.y < at + screen - 200 : true;
  const pct = progress && progress.total ? Math.round((100 * progress.done) / progress.total) : 0;
  const target = goals.data?.target_total ?? null;
  const dream = goals.data?.university ?? null;

  return (
    <View style={{ flex: 1, backgroundColor: NIGHT }}>
      <ScrollView
        ref={scroller}
        contentOffset={{ x: 0, y: startAt }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        scrollEventThrottle={64}
        onContentSizeChange={() => {
          if (opened.current) return;
          opened.current = true;
          if (startAt > 0) scroller.current?.scrollTo({ y: startAt, animated: false });
        }}
        onScroll={(e) => setTop(e.nativeEvent.contentOffset.y)}>
        <View style={{ height }}>
          {/* Countries, each its own colour, with its name faint and huge. */}
          {regions.map((g) => (
            <RegionBand key={g.country} g={g} first={g.country === 0} width={width} />
          ))}

          {/* The goal, at the top: the dream university when there is one, else the score. */}
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: GOAL, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 22, backgroundColor: 'rgba(58, 42, 7, 0.55)' }}>
            {dream?.logo_url ? (
              <Medallion name={dream.name} size={78} state="done" country={0} current logo={dream.logo_url} />
            ) : (
              <View style={{ width: 86, height: 86, borderRadius: 43, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e2ac34', borderWidth: 4, borderColor: '#ffe08a' }}>
                <Icon as={complete ? FlagIcon : Target} size={36} color="#3a2600" />
              </View>
            )}
            <Text variant="micro" style={{ color: GOLD, marginTop: 10 }}>
              {complete ? 'Journey complete' : dream ? 'Your dream' : 'Your goal'}
            </Text>
            <Text variant="callout" weight="bold" numberOfLines={2} style={{ color: '#ffffff', textAlign: 'center', maxWidth: 280 }}>
              {dream ? dream.name : target ? `${target} on the SAT` : title}
            </Text>
            {dream && target ? (
              <Text variant="caption" style={{ color: 'rgba(255,255,255,0.7)' }}>
                {target} on the SAT
              </Text>
            ) : null}
          </View>

          {/* The start, at the bottom. */}
          <View style={{ position: 'absolute', top: height - GROUND, left: 0, right: 0, height: GROUND }}>
            <Svg width="100%" height={110} viewBox="0 0 400 110" preserveAspectRatio="none" style={{ position: 'absolute', bottom: 0 }} aria-hidden>
              <Path d="M0 40 C 80 10, 150 50, 220 30 S 340 10, 400 32 L 400 110 L 0 110 Z" fill="#7a4e2a" />
              <Path d="M0 62 C 90 38, 170 70, 250 52 S 360 40, 400 56 L 400 110 L 0 110 Z" fill="#5f3b1f" />
            </Svg>
            <View style={{ position: 'absolute', bottom: 36, alignSelf: 'center' }}>
              <NamePill code={regions[0]?.code ?? null} text={`Start: ${regions[0]?.name ?? ''}`} />
            </View>
          </View>

          {/* The path: lit as far as the student has come. */}
          <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none" aria-hidden>
            {places[0] && <Path d={segment({ x: places[0].x, y: height - 78 }, places[0])} fill="none" stroke="#7dd3fc" strokeOpacity={0.85} strokeWidth={4} />}
            {places.slice(1).map((p, k) => {
              const a = places[k]!;
              const lit = reached != null && p.seq <= reached.seq;
              const d = pathBetween(a, p, regions, width);
              return (
                <G key={p.key}>
                  {lit && <Path d={d} fill="none" stroke={GOLD} strokeOpacity={0.28} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" />}
                  <Path d={d} fill="none" stroke={lit ? GOLD : 'rgba(255,255,255,0.14)'} strokeWidth={lit ? 10 : 9} strokeLinecap="round" strokeLinejoin="round" />
                  <Path d={d} fill="none" stroke={lit ? '#fff7d6' : 'rgba(255,255,255,0.55)'} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
                </G>
              );
            })}
            {places.length > 0 && <Path d={segment(places[places.length - 1]!, { x: width / 2, y: GOAL * 0.55 })} fill="none" stroke="rgba(246,195,67,0.35)" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />}
          </Svg>

          {places.map((p) => (
            // Straight on the canvas: on Android a view takes no touches outside its parent.
            <Fragment key={p.key}>{renderPlace(p, p === current)}</Fragment>
          ))}
        </View>
        <View style={{ height: tail, backgroundColor: '#5f3b1f' }} />
      </ScrollView>

      {/* Over the map: where this is, and how far along. */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 6, paddingHorizontal: 8, paddingBottom: 14, backgroundColor: 'rgba(6, 12, 24, 0.72)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={() => router.back()} hitSlop={6} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.12)' : 'transparent' })}>
            <Icon as={ArrowLeft} size={22} color="#ffffff" />
          </Pressable>
          <CountryFlag code={here?.code ?? null} size={30} />
          <View style={{ flex: 1 }}>
            <Text variant="headline" numberOfLines={1} accessibilityRole="header" style={{ color: '#ffffff' }}>
              {title}
            </Text>
            <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.7)' }}>
              {here?.name ?? ''}
            </Text>
          </View>
          <Text variant="caption" style={{ color: 'rgba(255,255,255,0.85)', paddingRight: 8, fontVariant: ['tabular-nums'] }}>
            {progress ? `${progress.done}/${progress.total} lessons` : `${total} lessons`}
          </Text>
        </View>
        {progress && (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Journey progress" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: 4, borderRadius: 2, marginTop: 10, marginHorizontal: 8, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
            <View style={{ height: 4, width: `${pct}%`, backgroundColor: GOLD }} />
          </View>
        )}
        {chips && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, marginHorizontal: 8 }}>{chips}</View>}
      </View>

      {/* Continue, and back to the current stop. */}
      {next && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 12, gap: 8 }}>
          {current && !currentVisible && (
            <Pressable
              onPress={() => scroller.current?.scrollTo({ y: Math.max(0, current.y - screen * 0.6), animated: true })}
              accessibilityRole="button"
              accessibilityLabel="Go to the current stop"
              style={{ alignSelf: 'flex-end', height: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(246,195,67,0.5)', backgroundColor: 'rgba(0,0,0,0.7)' }}>
              <Icon as={current.y > at + screen / 2 ? ArrowDown : ArrowUp} size={14} color={GOLD} />
              <Text variant="caption" style={{ color: GOLD }}>
                Current stop
              </Text>
            </Pressable>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(11, 20, 38, 0.94)', padding: 10, paddingLeft: 12 }}>
            <Medallion name={next.university} size={38} state="open" country={next.country} logo={next.logo} />
            <View style={{ flex: 1 }}>
              <Text variant="callout" weight="bold" numberOfLines={1} style={{ color: '#ffffff' }}>
                {next.title}
              </Text>
              <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.65)' }}>
                {next.subtitle}
              </Text>
            </View>
            <Pressable
              onPress={next.onPress}
              accessibilityRole="button"
              accessibilityLabel={next.label}
              style={({ pressed }) => ({ height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, borderRadius: 22, backgroundColor: pressed ? '#ffd25e' : GOLD })}>
              <Text variant="subhead" weight="bold" style={{ color: '#1a1300' }}>
                Continue
              </Text>
              <Icon as={ArrowRight} size={15} color="#1a1300" strokeWidth={2.4} />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

/** A small note in the map's header, white on the night. */
export function MapChip({ icon, text }: { icon?: typeof Lock; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 10, paddingVertical: 5 }}>
      {icon && <Icon as={icon} size={13} color="rgba(255,255,255,0.9)" />}
      <Text variant="caption" numberOfLines={1} style={{ flexShrink: 1, color: 'rgba(255,255,255,0.9)' }}>
        {text}
      </Text>
    </View>
  );
}

function NamePill({ code, text, locked = false }: { code: string | null; text: string; locked?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(11, 20, 38, 0.9)', paddingVertical: 5, paddingLeft: 5, paddingRight: 14 }}>
      <CountryFlag code={code} size={22} />
      <Text variant="footnote" weight="bold" numberOfLines={1} style={{ color: '#ffffff' }}>
        {text}
      </Text>
      {locked && <Icon as={Lock} size={13} color={GOLD} />}
    </View>
  );
}

function RegionBand({ g, first, width }: { g: Region; first: boolean; width: number }) {
  const color = REGION_COLORS[g.country % REGION_COLORS.length]!;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: g.top, height: g.bottom - g.top, backgroundColor: color, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }} aria-hidden>
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ width: width - 24, textAlign: 'center', fontFamily: fonts.extraBold, fontSize: 64, textTransform: 'uppercase', color: 'rgba(255,255,255,0.05)' }}>
          {g.name}
        </Text>
      </View>
      {!first && <Wall g={g} width={width} />}
    </View>
  );
}

/** The border into this country: a castle wall with a gate and the country's name. */
function Wall({ g, width }: { g: Region; width: number }) {
  const teeth = Math.ceil(width / 44);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Border: ${g.name}${g.locked ? ', locked' : ''}`} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 84, backgroundColor: '#a9aec3' }}>
        {[21, 42, 63].map((y) => (
          <View key={y} style={{ position: 'absolute', left: 0, right: 0, top: y, height: 2, backgroundColor: 'rgba(0,0,0,0.12)' }} />
        ))}
      </View>
      {/* Battlements */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 84, height: 18, flexDirection: 'row' }}>
        {Array.from({ length: teeth }, (_, i) => (
          <View key={i} style={{ width: 26, height: 18, marginRight: 18, backgroundColor: '#b9bed2' }} />
        ))}
      </View>
      {/* Towers */}
      {[{ left: 8 }, { right: 8 }].map((side, i) => (
        <View key={i} style={{ position: 'absolute', bottom: 0, width: 46, height: 140, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: '#8d93ab', alignItems: 'center', ...side }}>
          <View style={{ width: 8, height: 20, borderRadius: 4, marginTop: 24, backgroundColor: 'rgba(0,0,0,0.45)' }} />
        </View>
      ))}
      {/* The gate */}
      <View style={{ position: 'absolute', bottom: 0, alignSelf: 'center', width: 64, height: 70, borderTopLeftRadius: 32, borderTopRightRadius: 32, borderWidth: 4, borderBottomWidth: 0, borderColor: '#7b8199', backgroundColor: g.locked ? '#3a2a1a' : '#6b4423', alignItems: 'center', justifyContent: 'center' }}>
        {g.locked && <Icon as={Lock} size={20} color={GOLD} />}
      </View>
      <View style={{ position: 'absolute', bottom: 116, alignSelf: 'center' }}>
        <NamePill code={g.code} text={g.name} locked={g.locked} />
      </View>
    </View>
  );
}

/** A stop on the path: its university's medallion, its number, a tick or a lock, its title under it. */
export function StopNode({ x, y, number, title, university, logo, state, country, current, label, badge, onOpen }: { x: number; y: number; number: number; title: string; university: string; logo: string | null; state: NodeState; country: number; current: boolean; label: string; badge?: ReactNode; onOpen: () => void }) {
  const size = 68;
  const box = 176; // wide enough for the label; the node is centred on the stop
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ position: 'absolute', left: x - box / 2, top: y - (size + 8) / 2, width: box, alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
      <View>
        <Medallion name={university} size={size} state={state} country={country} current={current} logo={logo} />
        <View style={{ position: 'absolute', left: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: NIGHT, backgroundColor: state === 'locked' ? '#4b5468' : GOLD }}>
          <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 11, color: state === 'locked' ? 'rgba(255,255,255,0.8)' : '#1a1300' }}>
            {number}
          </Text>
        </View>
        {state !== 'open' && (
          <View style={{ position: 'absolute', right: -2, top: -2, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: NIGHT, backgroundColor: state === 'done' ? '#22c55e' : '#4b5468' }}>
            <Icon as={state === 'done' ? Check : Lock} size={state === 'done' ? 13 : 11} color="#ffffff" strokeWidth={state === 'done' ? 3 : 2} />
          </View>
        )}
        {badge}
      </View>
      <View style={{ marginTop: 8, maxWidth: box, borderRadius: 10, borderWidth: 1, borderColor: state === 'locked' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.15)', backgroundColor: state === 'locked' ? 'rgba(11, 20, 38, 0.7)' : 'rgba(11, 20, 38, 0.92)', paddingHorizontal: 12, paddingVertical: 6 }}>
        <Text variant="footnote" weight="bold" numberOfLines={2} style={{ textAlign: 'center', color: state === 'locked' ? 'rgba(255,255,255,0.6)' : '#ffffff' }}>
          {title}
        </Text>
        <Text allowFontScaling={false} numberOfLines={1} style={{ textAlign: 'center', fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: state === 'locked' ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.7)' }}>
          {university}
        </Text>
      </View>
    </Pressable>
  );
}

/** A small round badge at a medallion's foot (a stop's checkpoint: passed, or tried). */
export function NodeBadge({ icon, tone }: { icon: typeof Check; tone: 'good' | 'gold' }) {
  return (
    <View style={{ position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: NIGHT, backgroundColor: tone === 'good' ? '#22c55e' : GOLD }} aria-hidden>
      <Icon as={icon} size={12} color={tone === 'good' ? '#ffffff' : '#1a1300'} strokeWidth={2.5} />
    </View>
  );
}

/**
 * A test on the path (the Foundation course's month test): a gold trophy
 * tile turned on its corner, with its title and a line under it.
 */
export function TestNode({ x, y, title, detail, state, label, onOpen }: { x: number; y: number; title: string; detail: string; state: NodeState; label: string; onOpen: () => void }) {
  const locked = state === 'locked';
  const box = 176;
  const size = 54;
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ position: 'absolute', left: x - box / 2, top: y - (size + 8) / 2, width: box, alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: size + 8, height: size + 8, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size, height: size, borderRadius: 14, borderWidth: 3, transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center', borderColor: locked ? '#5b6478' : '#ffe08a', backgroundColor: locked ? '#4a5266' : '#e2ac34' }}>
          <View style={{ transform: [{ rotate: '-45deg' }] }}>
            <Icon as={Trophy} size={24} color={locked ? 'rgba(255,255,255,0.6)' : '#3a2600'} />
          </View>
        </View>
        {state !== 'open' && (
          <View style={{ position: 'absolute', right: -4, top: -4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: NIGHT, backgroundColor: state === 'done' ? '#22c55e' : '#4b5468' }}>
            <Icon as={state === 'done' ? Check : Lock} size={state === 'done' ? 13 : 11} color="#ffffff" strokeWidth={state === 'done' ? 3 : 2} />
          </View>
        )}
      </View>
      <View style={{ marginTop: 6, maxWidth: box, borderRadius: 10, borderWidth: 1, borderColor: locked ? 'rgba(246,195,67,0.15)' : 'rgba(246,195,67,0.4)', backgroundColor: locked ? 'rgba(11, 20, 38, 0.7)' : 'rgba(31, 24, 3, 0.92)', paddingHorizontal: 12, paddingVertical: 6 }}>
        <Text variant="footnote" weight="bold" numberOfLines={1} style={{ textAlign: 'center', color: locked ? 'rgba(246,195,67,0.6)' : GOLD }}>
          {title}
        </Text>
        <Text allowFontScaling={false} numberOfLines={1} style={{ textAlign: 'center', fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: locked ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.75)' }}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * An extra stop on the path (a group's revision stop after a lesson, spec
 * 42.5): a small round node in the stop's colours (gold done, white open,
 * grey locked), a ring when it is where the student is, its title and a
 * line under it.
 */
export function ExtraNode({ x, y, title, detail, state, current, label, onOpen }: { x: number; y: number; title: string; detail: string; state: NodeState; current: boolean; label: string; onOpen: () => void }) {
  const locked = state === 'locked';
  const done = state === 'done';
  const box = 150;
  const size = 40;
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ position: 'absolute', left: x - box / 2, top: y - (size + 12) / 2, width: box, alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: size + 12, height: size + 12, borderRadius: (size + 12) / 2, alignItems: 'center', justifyContent: 'center', borderWidth: current ? 3 : 0, borderColor: 'rgba(246,195,67,0.6)' }}>
        <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center', borderColor: locked ? '#5b6478' : done ? '#ffe08a' : '#cfe3ff', backgroundColor: locked ? '#4a5266' : done ? '#e2ac34' : '#ffffff' }}>
          <Icon as={Repeat2} size={18} color={locked ? 'rgba(255,255,255,0.6)' : done ? '#3a2600' : NIGHT} strokeWidth={2.2} />
        </View>
        {state !== 'open' && (
          <View style={{ position: 'absolute', right: -2, top: -2, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: NIGHT, backgroundColor: done ? '#22c55e' : '#4b5468' }}>
            <Icon as={done ? Check : Lock} size={done ? 11 : 9} color="#ffffff" strokeWidth={done ? 3 : 2} />
          </View>
        )}
      </View>
      <View style={{ marginTop: 4, maxWidth: box, borderRadius: 9, borderWidth: 1, borderColor: locked ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.15)', backgroundColor: locked ? 'rgba(11, 20, 38, 0.7)' : 'rgba(11, 20, 38, 0.92)', paddingHorizontal: 10, paddingVertical: 4 }}>
        <Text allowFontScaling={false} numberOfLines={1} style={{ textAlign: 'center', fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: locked ? 'rgba(255,255,255,0.6)' : '#ffffff' }}>
          {title}
        </Text>
        <Text allowFontScaling={false} numberOfLines={1} style={{ textAlign: 'center', fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: locked ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.7)' }}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}
