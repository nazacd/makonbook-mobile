import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Flag as FlagIcon, Lock, Target } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { CountryFlag, Medallion } from '@/components/roadmap/Medallion';
import { Text } from '@/components/Text';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { useGoals } from '@/lib/api/learning';
import { useRoadmap, type Roadmap } from '@/lib/api/roadmaps';
import { confirm } from '@/lib/confirm';
import { GOAL, GROUND, layout, pathBetween, REGION_COLORS, segment, type Region, type Stop } from '@/lib/roadmap/journey';

// The journey (the web's RoadmapMap): a night map scrolled bottom to top: the
// start, each country's stops (a university each, a unit of the course) along
// a lit path, a border wall into every next country, the goal at the top.
// Done stops are gold, the current one has a halo, later ones are locked.
// Free accounts see the countries after the first behind a closed gate. It is
// the same night in both themes: its colours are its own.

const NIGHT = '#0d1b33';
const GOLD = '#f6c343';

export default function RoadmapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const roadmap = useRoadmap(id);
  if (!roadmap.data) {
    return (
      <View style={{ flex: 1, backgroundColor: NIGHT, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        {roadmap.isError ? (
          <>
            <View style={{ alignSelf: 'stretch' }}>
              <Notice tone="error" title="Couldn’t open the map" message={describeError(roadmap.error)} />
            </View>
            <Button label="Try again" onPress={() => roadmap.refetch()} loading={roadmap.isFetching} style={{ alignSelf: 'stretch' }} />
            <Button label="Back" variant="secondary" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
          </>
        ) : (
          <ActivityIndicator size="large" color={GOLD} accessibilityLabel="Loading" />
        )}
      </View>
    );
  }
  return <Journey r={roadmap.data} />;
}

function Journey({ r }: { r: Roadmap }) {
  const insets = useSafeAreaInsets();
  const { width, height: screen } = useWindowDimensions();
  const goals = useGoals();
  const scroller = useRef<ScrollView>(null);
  const [top, setTop] = useState<number | null>(null);

  const { height, regions, stops } = useMemo(() => layout(r, width), [r, width]);
  const current = stops.find((s) => s.unit.id === r.current?.unit_id) ?? null;
  const lastDone = [...stops].reverse().find((s) => s.unit.status === 'done') ?? null;
  // Where the lit path ends: the current stop, else the last one done.
  const reached = current ?? lastDone;
  // Opens on the current stop (the start when nothing's begun).
  // Below the canvas: more ground, so the start can scroll clear of the Continue bar.
  const tail = insets.bottom + 84;
  const startAt = Math.max(0, Math.min(height + tail - screen, (reached ? reached.y : height) - screen * 0.6));
  const at = top ?? startAt;

  // The country in the middle of the view, for the header.
  const mid = at + screen / 2;
  const here = regions.find((g) => mid >= g.top && mid < g.bottom) ?? (mid >= (regions[0]?.bottom ?? 0) ? regions[0] : regions[regions.length - 1]);
  const currentVisible = current ? current.y > at + 120 && current.y < at + screen - 200 : true;
  const pct = r.lessons_total ? Math.round((100 * r.lessons_done) / r.lessons_total) : 0;
  const target = goals.data?.target_total ?? null;
  const dream = goals.data?.university ?? null;
  const done = !r.current && r.lessons_done === r.lessons_total;

  const open = (s: Stop) => {
    if (s.unit.lock === 'enrolled_only') {
      confirm({
        title: 'The rest of the journey is locked',
        message: 'Free accounts travel through the first country. Enrol at SATMAKON to continue the journey, with every lesson, level check and homework.',
        confirm: 'OK',
        cancel: 'Close',
        onConfirm: () => {},
      });
    } else if (s.unit.status !== 'locked') router.push({ pathname: '/roadmap/[id]/unit/[unitId]', params: { id: r.id, unitId: s.unit.id } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: NIGHT }}>
      <ScrollView
        ref={scroller}
        contentOffset={{ x: 0, y: startAt }}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        scrollEventThrottle={64}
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
                <Icon as={done ? FlagIcon : Target} size={36} color="#3a2600" />
              </View>
            )}
            <Text variant="micro" style={{ color: GOLD, marginTop: 10 }}>
              {done ? 'Journey complete' : dream ? 'Your dream' : 'Your goal'}
            </Text>
            <Text variant="callout" weight="bold" numberOfLines={2} style={{ color: '#ffffff', textAlign: 'center', maxWidth: 280 }}>
              {dream ? dream.name : target ? `${target} on the SAT` : r.title}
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
            {stops[0] && <Path d={segment({ x: stops[0].x, y: height - 78 }, stops[0])} fill="none" stroke="#7dd3fc" strokeOpacity={0.85} strokeWidth={4} />}
            {stops.slice(1).map((s, k) => {
              const a = stops[k]!;
              const lit = reached != null && s.index <= reached.index;
              const d = pathBetween(a, s, regions, width);
              return (
                <G key={s.unit.id}>
                  {lit && <Path d={d} fill="none" stroke={GOLD} strokeOpacity={0.28} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" />}
                  <Path d={d} fill="none" stroke={lit ? GOLD : 'rgba(255,255,255,0.14)'} strokeWidth={lit ? 10 : 9} strokeLinecap="round" strokeLinejoin="round" />
                  <Path d={d} fill="none" stroke={lit ? '#fff7d6' : 'rgba(255,255,255,0.55)'} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
                </G>
              );
            })}
            {stops.length > 0 && <Path d={segment(stops[stops.length - 1]!, { x: width / 2, y: GOAL * 0.55 })} fill="none" stroke="rgba(246,195,67,0.35)" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />}
          </Svg>

          {stops.map((s) => (
            <StopNode key={s.unit.id} s={s} current={s === current} onOpen={() => open(s)} />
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
              {r.title}
            </Text>
            <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.7)' }}>
              {here?.name ?? ''}
            </Text>
          </View>
          <Text variant="caption" style={{ color: 'rgba(255,255,255,0.85)', paddingRight: 8, fontVariant: ['tabular-nums'] }}>
            {r.lessons_done}/{r.lessons_total} lessons
          </Text>
        </View>
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Journey progress" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: 4, borderRadius: 2, marginTop: 10, marginHorizontal: 8, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
          <View style={{ height: 4, width: `${pct}%`, backgroundColor: GOLD }} />
        </View>
      </View>

      {/* Continue, and back to the current stop. */}
      {r.current && current && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 12, gap: 8 }}>
          {!currentVisible && (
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
            <Medallion name={current.unit.stop.university} size={38} state="open" country={current.country} logo={current.unit.stop.logo_url} />
            <View style={{ flex: 1 }}>
              <Text variant="callout" weight="bold" numberOfLines={1} style={{ color: '#ffffff' }}>
                {r.current.unit_title}
              </Text>
              <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.65)' }}>
                {r.current.university}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push({ pathname: '/roadmap/[id]/lesson/[lessonId]', params: { id: r.id, lessonId: r.current!.lesson_id } })}
              accessibilityRole="button"
              accessibilityLabel={`Continue: ${r.current.lesson_title}`}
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

function StopNode({ s, current, onOpen }: { s: Stop; current: boolean; onOpen: () => void }) {
  const u = s.unit;
  const state = u.status === 'done' ? 'done' : u.status === 'open' ? 'open' : 'locked';
  const lessonsDone = u.lessons.filter((l) => l.status === 'done').length;
  const size = 68;
  const box = 176; // wide enough for the label; the node is centred on the stop
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Stop ${s.index + 1}: ${u.title}, ${u.stop.university}. ${state === 'done' ? 'Done' : state === 'open' ? `${lessonsDone} of ${u.lessons.length} lessons done` : u.lock === 'enrolled_only' ? 'For SATMAKON students' : 'Locked'}`}
      style={({ pressed }) => ({ position: 'absolute', left: s.x - box / 2, top: s.y - (size + 8) / 2, width: box, alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
      <View>
        <Medallion name={u.stop.university} size={size} state={state} country={s.country} current={current} logo={u.stop.logo_url} />
        <View style={{ position: 'absolute', left: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: NIGHT, backgroundColor: state === 'locked' ? '#4b5468' : GOLD }}>
          <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 11, color: state === 'locked' ? 'rgba(255,255,255,0.8)' : '#1a1300' }}>
            {s.index + 1}
          </Text>
        </View>
        {state !== 'open' && (
          <View style={{ position: 'absolute', right: -2, top: -2, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: NIGHT, backgroundColor: state === 'done' ? '#22c55e' : '#4b5468' }}>
            <Icon as={state === 'done' ? Check : Lock} size={state === 'done' ? 13 : 11} color="#ffffff" strokeWidth={state === 'done' ? 3 : 2} />
          </View>
        )}
      </View>
      <View style={{ marginTop: 8, maxWidth: box, borderRadius: 10, borderWidth: 1, borderColor: state === 'locked' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.15)', backgroundColor: state === 'locked' ? 'rgba(11, 20, 38, 0.7)' : 'rgba(11, 20, 38, 0.92)', paddingHorizontal: 12, paddingVertical: 6 }}>
        <Text variant="footnote" weight="bold" numberOfLines={2} style={{ textAlign: 'center', color: state === 'locked' ? 'rgba(255,255,255,0.6)' : '#ffffff' }}>
          {u.title}
        </Text>
        <Text allowFontScaling={false} numberOfLines={1} style={{ textAlign: 'center', fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: state === 'locked' ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.7)' }}>
          {u.stop.university}
        </Text>
      </View>
    </Pressable>
  );
}
