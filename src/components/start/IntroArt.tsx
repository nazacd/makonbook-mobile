import { ArrowRight, Check, Crown, Flag, Flame, Lightbulb, Minus, Play, Sparkles, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { ShieldMark } from '@/components/brand/Logo';
import { Icon } from '@/components/Icon';
import { FixedTextScale, Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { fonts } from '@/design/typography';

// The pictures on the first run's slides: a small phone, drawn here, showing
// one of the app's own screens in miniature (the road, a test's result, the
// board), with one piece of it lifted out beside the phone. Drawn from the
// app's colours, so they follow the theme and stay sharp at any size.
// Decoration: the slide's words say what they show.
//
// Each plays one entrance the first time its slide is the one shown (the road
// draws itself, the ring fills, the podium rises) and then rests: nothing here
// moves without end. With Reduce Motion it is simply there.

export type IntroArtProps = {
  /** The room the slide has for its picture. */
  height: number;
  /** True from the first time the slide is the one on screen. */
  shown: boolean;
};

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** The night the road and the podium stand in: the same deep violet in both themes, so what is on it stays white and gold. */
const NIGHT = '#2c0066';
const GOLD_INK = '#3a2a00';
const DEVICE = 188;
const SCREEN = DEVICE - 10 - 20; // inside the bezel and the screen's own margins

/** The entrance's clock: 0 → 1 once, when the slide is first shown. */
function useEntrance(shown: boolean, duration = 1800) {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!shown) return;
    t.value = reduceMotion ? 1 : withTiming(1, { duration, easing: Easing.linear });
  }, [shown, reduceMotion, duration, t]);
  return t;
}

/** How far along its own part of the entrance a piece is, eased out. */
function part(t: number, from: number, to: number) {
  'worklet';
  const p = interpolate(t, [from, to], [0, 1], Extrapolation.CLAMP);
  return 1 - (1 - p) * (1 - p);
}

/** A piece that comes in during its own part of the entrance: it fades in and settles from a little below (or from smaller). */
function Piece({ t, from, to, rise = 6, grow = false, style, children }: { t: SharedValue<number>; from: number; to: number; rise?: number; grow?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const animated = useAnimatedStyle(() => {
    const p = part(t.value, from, to);
    return { opacity: p, transform: grow ? [{ scale: 0.8 + 0.2 * p }] : [{ translateY: (1 - p) * rise }] };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A placeholder line of text. */
function Line({ width, strong = false }: { width: number | `${number}%`; strong?: boolean }) {
  const colors = useColors();
  return <View style={{ width, height: 6, borderRadius: 3, backgroundColor: strong ? colors.lineStrong : colors.track }} />;
}

function Small({ children, size = 9, color, bold = true }: { children: ReactNode; size?: number; color: string; bold?: boolean }) {
  return (
    <Text numberOfLines={1} style={{ fontFamily: bold ? fonts.extraBold : fonts.semiBold, fontSize: size, lineHeight: Math.round(size * 1.3), color }}>
      {children}
    </Text>
  );
}

/** The piece lifted out of the phone: a small label with an icon, beside the device. */
function Chip({ t, from, to, icon, label, bg, fg, top, side }: { t: SharedValue<number>; from: number; to: number; icon: LucideIcon; label: string; bg: string; fg: string; top: number; side: 'left' | 'right' }) {
  const animated = useAnimatedStyle(() => {
    const p = part(t.value, from, to);
    return { opacity: p, transform: [{ translateY: (1 - p) * -8 }, { rotate: `${(1 - p) * (side === 'right' ? -8 : 8)}deg` }] };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', top, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6, backgroundColor: bg, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
        // Half over the phone's edge, half over the stage.
        side === 'right' ? { left: '50%', marginLeft: DEVICE / 2 - 34 } : { right: '50%', marginRight: DEVICE / 2 - 34 },
        animated,
      ]}>
      <Icon as={icon} size={13} color={fg} strokeWidth={2.4} />
      <Small size={10} color={fg}>
        {label}
      </Small>
    </Animated.View>
  );
}

/** The stage and the phone on it. The phone is taller than the stage: its lower end is cut off, like a screen that goes on. */
function PhoneMock({ height, t, chip, children }: { height: number; t: SharedValue<number>; chip?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const rise = useAnimatedStyle(() => {
    const p = part(t.value, 0, 0.2);
    return { opacity: p, transform: [{ translateY: (1 - p) * 16 }] };
  });
  return (
    <FixedTextScale>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: '100%', maxWidth: 340, height, alignSelf: 'center', borderRadius: 28, backgroundColor: colors.accentTint, overflow: 'hidden', alignItems: 'center' }}>
        <View style={{ position: 'absolute', left: -70, top: -90, width: 230, height: 230, borderRadius: 115, backgroundColor: withAlpha(colors.accent, 0.08) }} />
        <View style={{ position: 'absolute', right: -50, bottom: -70, width: 170, height: 170, borderRadius: 85, backgroundColor: withAlpha(colors.accent, 0.08) }} />
        <Animated.View style={[{ marginTop: 16, width: DEVICE, height: height + 8, borderRadius: 34, borderWidth: 5, borderColor: colors.primaryDeep, backgroundColor: colors.bg, overflow: 'hidden' }, rise]}>
          <View style={{ alignSelf: 'center', marginTop: 8, width: 40, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, marginTop: 9, height: 18 }}>
            <ShieldMark size={13} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Small color={colors.accent}>SATMAKON</Small>
            </View>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: colors.surface2 }} />
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: colors.primary }} />
          </View>
          <View style={{ paddingHorizontal: 10, paddingTop: 8, gap: 8 }}>{children}</View>
        </Animated.View>
        {chip}
      </View>
    </FixedTextScale>
  );
}

// --- 1. The road ---

// The road on its night card, in the card's own coordinates.
const ROAD = { w: SCREEN, h: 116 };
const DONE = { x: 22, y: 92 };
const NOW = { x: 80, y: 60 };
const DREAM = { x: 136, y: 26 };
const TRAVELLED = `M${DONE.x} ${DONE.y} C 60 ${DONE.y}, 48 ${NOW.y}, ${NOW.x} ${NOW.y}`;
const WHOLE = `${TRAVELLED} S 100 ${DREAM.y}, ${DREAM.x} ${DREAM.y}`;
/** The travelled part's length, for drawing it stroke by stroke (measured once, along its curve). */
const TRAVELLED_LENGTH = (() => {
  const [p0, p1, p2, p3] = [DONE, { x: 60, y: DONE.y }, { x: 48, y: NOW.y }, NOW];
  const at = (s: number) => ({
    x: (1 - s) ** 3 * p0.x + 3 * (1 - s) ** 2 * s * p1.x + 3 * (1 - s) * s * s * p2.x + s ** 3 * p3.x,
    y: (1 - s) ** 3 * p0.y + 3 * (1 - s) ** 2 * s * p1.y + 3 * (1 - s) * s * s * p2.y + s ** 3 * p3.y,
  });
  let length = 0;
  let prev = at(0);
  for (let i = 1; i <= 40; i++) {
    const next = at(i / 40);
    length += Math.hypot(next.x - prev.x, next.y - prev.y);
    prev = next;
  }
  return Math.ceil(length);
})();

/** The road: a winding path on a night card, a stop done, the next one lit, the dream university's flag at the top. */
export function JourneyArt({ height, shown }: IntroArtProps) {
  const colors = useColors();
  const t = useEntrance(shown);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: TRAVELLED_LENGTH * (1 - part(t.value, 0.18, 0.66)) }));
  const coin = (at: { x: number; y: number }, size: number, bg: string): ViewStyle => ({ position: 'absolute', left: at.x - size / 2, top: at.y - size / 2, width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg });
  return (
    <PhoneMock height={height} t={t} chip={<Chip t={t} from={0.72} to={0.95} icon={Flag} label="Your dream" bg={colors.gold} fg={GOLD_INK} top={30} side="right" />}>
      <View style={{ width: ROAD.w, height: ROAD.h, borderRadius: 14, backgroundColor: NIGHT, overflow: 'hidden' }}>
        {[
          [18, 16, 3],
          [58, 30, 2],
          [104, 12, 2],
          [142, 70, 3],
          [36, 60, 2],
        ].map(([x, y, r], i) => (
          <View key={i} style={{ position: 'absolute', left: x, top: y, width: r! * 2, height: r! * 2, borderRadius: r, backgroundColor: colors.gold, opacity: 0.7 }} />
        ))}
        <Svg width={ROAD.w} height={ROAD.h} viewBox={`0 0 ${ROAD.w} ${ROAD.h}`} style={{ position: 'absolute' }}>
          <Path d={WHOLE} stroke={withAlpha('#ffffff', 0.22)} strokeWidth={9} strokeLinecap="round" fill="none" />
          <AnimatedPath d={TRAVELLED} stroke={colors.gold} strokeWidth={9} strokeLinecap="round" fill="none" strokeDasharray={[TRAVELLED_LENGTH, TRAVELLED_LENGTH]} animatedProps={drawn} />
        </Svg>
        <Piece t={t} from={0.14} to={0.3} grow style={coin(DONE, 22, colors.gold)}>
          <Icon as={Check} size={13} color={GOLD_INK} strokeWidth={3.2} />
        </Piece>
        {/* The stop being studied now: a still halo, not a pulse. */}
        <Piece t={t} from={0.5} to={0.68} grow style={coin(NOW, 38, withAlpha('#ffffff', 0.22))} />
        <Piece t={t} from={0.5} to={0.68} grow style={coin(NOW, 26, '#ffffff')}>
          <Icon as={Play} size={12} color={NIGHT} strokeWidth={3} />
        </Piece>
        <Piece t={t} from={0.66} to={0.84} grow style={coin(DREAM, 26, colors.gold)}>
          <Icon as={Flag} size={13} color={GOLD_INK} strokeWidth={2.6} />
        </Piece>
      </View>
      <Piece t={t} from={0.56} to={0.8} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 8 }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
          <Icon as={Play} size={12} color={colors.onPrimary} strokeWidth={3} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Small size={10} color={colors.ink}>
            Geometry
          </Small>
          <Small size={8} color={colors.ink2} bold={false}>
            Lesson 4 of 12
          </Small>
        </View>
        <View style={{ width: 24, height: 20, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gold }}>
          <Icon as={ArrowRight} size={12} color={GOLD_INK} strokeWidth={3} />
        </View>
      </Piece>
      <Piece t={t} from={0.66} to={0.9} style={{ gap: 6, paddingHorizontal: 2, paddingTop: 2 }}>
        <Line width="74%" strong />
        <Line width="52%" />
        <Line width="64%" />
      </Piece>
    </PhoneMock>
  );
}

// --- 2. A result ---

const RING = { size: 64, stroke: 6 };
const RING_R = (RING.size - RING.stroke) / 2;
const RING_C = 2 * Math.PI * RING_R;

/** A result: the score in a ring that fills, right, wrong and blank counted, and an answer explained. */
export function ResultArt({ height, shown }: IntroArtProps) {
  const colors = useColors();
  const t = useEntrance(shown);
  const filled = useAnimatedProps(() => ({ strokeDashoffset: RING_C * (1 - 0.86 * part(t.value, 0.12, 0.62)) }));
  const tile = (from: number, icon: LucideIcon, n: string, bg: string, fg: string) => (
    <Piece key={n} t={t} from={from} to={from + 0.16} style={{ flex: 1, alignItems: 'center', gap: 3, borderRadius: 11, backgroundColor: colors.surface2, paddingVertical: 8 }}>
      <View style={{ width: 20, height: 20, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
        <Icon as={icon} size={12} color={fg} strokeWidth={3.2} />
      </View>
      <Small size={11} color={colors.ink}>
        {n}
      </Small>
    </Piece>
  );
  return (
    <PhoneMock
      height={height}
      t={t}
      // Beside the explanation it names, or as low as a short stage lets it sit.
      chip={<Chip t={t} from={0.76} to={0.96} icon={Lightbulb} label="Explained" bg={colors.surface} fg={colors.accent} top={Math.min(height - 44, 226)} side="right" />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, backgroundColor: colors.accentTint, padding: 10 }}>
        <View style={{ width: RING.size, height: RING.size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={RING.size} height={RING.size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={RING.size / 2} cy={RING.size / 2} r={RING_R} stroke={withAlpha(colors.accent, 0.18)} strokeWidth={RING.stroke} fill="none" />
            <AnimatedCircle cx={RING.size / 2} cy={RING.size / 2} r={RING_R} stroke={colors.primary} strokeWidth={RING.stroke} strokeLinecap="round" fill="none" strokeDasharray={[RING_C, RING_C]} animatedProps={filled} />
          </Svg>
          <Piece t={t} from={0.5} to={0.66} rise={0}>
            <Small size={13} color={colors.ink}>
              1380
            </Small>
          </Piece>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Small size={10} color={colors.ink}>
            Mock test 3
          </Small>
          <Small size={8} color={colors.ink2} bold={false}>
            Math 720
          </Small>
          <Small size={8} color={colors.ink2} bold={false}>
            R&W 660
          </Small>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {tile(0.52, Check, '44', colors.good, '#ffffff')}
        {tile(0.58, X, '8', colors.bad, '#ffffff')}
        {tile(0.64, Minus, '2', colors.track, colors.ink2)}
      </View>
      <Piece t={t} from={0.72} to={0.92} style={{ flexDirection: 'row', gap: 8, borderRadius: 11, borderLeftWidth: 3, borderLeftColor: colors.info, backgroundColor: colors.infoTint, padding: 8 }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.info }}>
          <Small size={9} color="#ffffff">
            B
          </Small>
        </View>
        <View style={{ flex: 1, gap: 5, paddingTop: 2 }}>
          <Small size={9} color={colors.info}>
            Why B is right
          </Small>
          <Line width="92%" />
          <Line width="60%" />
        </View>
      </Piece>
      <Piece t={t} from={0.8} to={0.98} style={{ gap: 6, paddingHorizontal: 2 }}>
        <Line width="70%" strong />
        <Line width="46%" />
      </Piece>
    </PhoneMock>
  );
}

// --- 3. The climb ---

const PODIUM = [
  { place: 2, height: 44, medal: '#c9ced8', initials: 'DK', from: 0.18 },
  { place: 1, height: 64, medal: '#f6c343', initials: 'You', from: 0.28 },
  { place: 3, height: 32, medal: '#d9905a', initials: 'SR', from: 0.38 },
];

/** One step of the podium: it grows from the floor, then its medal lands on it. */
function Step({ t, place, height, medal, initials, from }: (typeof PODIUM)[number] & { t: SharedValue<number> }) {
  const grown = useAnimatedStyle(() => ({ height: 6 + (height - 6) * part(t.value, from, from + 0.3) }));
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
      <Piece t={t} from={from + 0.26} to={from + 0.44} rise={-6} style={{ alignItems: 'center', gap: 1 }}>
        {place === 1 && <Icon as={Crown} size={12} color="#f6c343" strokeWidth={2.4} />}
        <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: medal }}>
          <Small size={initials.length > 2 ? 7 : 8} color={GOLD_INK}>
            {initials}
          </Small>
        </View>
      </Piece>
      <Animated.View style={[{ width: '100%', borderTopLeftRadius: 8, borderTopRightRadius: 8, alignItems: 'center', backgroundColor: withAlpha('#ffffff', place === 1 ? 0.26 : 0.15), overflow: 'hidden' }, grown]}>
        <Small size={11} color="#ffffff">
          {place}
        </Small>
      </Animated.View>
    </View>
  );
}

/** The climb: the board's podium rising, a level filling, and the streak that keeps it going. */
export function ClimbArt({ height, shown }: IntroArtProps) {
  const colors = useColors();
  const t = useEntrance(shown);
  const level = useAnimatedStyle(() => ({ width: `${62 * part(t.value, 0.55, 0.95)}%` }));
  const row = (from: number, rank: string, tint: string, width: `${number}%`) => (
    <Piece key={rank} t={t} from={from} to={from + 0.18} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 10, backgroundColor: colors.surface2, paddingHorizontal: 8, paddingVertical: 7 }}>
      <Small size={9} color={colors.ink3}>
        {rank}
      </Small>
      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: tint }} />
      <View style={{ flex: 1 }}>
        <Line width={width} />
      </View>
      <View style={{ width: 18, height: 6, borderRadius: 3, backgroundColor: withAlpha(colors.accent, 0.4) }} />
    </Piece>
  );
  return (
    <PhoneMock height={height} t={t} chip={<Chip t={t} from={0.74} to={0.96} icon={Flame} label="7 days" bg={colors.surface} fg={colors.orange} top={30} side="right" />}>
      <View style={{ height: 112, borderRadius: 14, backgroundColor: NIGHT, paddingHorizontal: 14, paddingTop: 8, flexDirection: 'row', alignItems: 'flex-end', gap: 6, overflow: 'hidden' }}>
        {PODIUM.map((step) => (
          <Step key={step.place} t={t} {...step} />
        ))}
      </View>
      <Piece t={t} from={0.5} to={0.7} style={{ gap: 5, borderRadius: 11, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Icon as={Sparkles} size={12} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Small size={10} color={colors.ink}>
              Level 4
            </Small>
          </View>
          <Small size={8} color={colors.ink2} bold={false}>
            620 XP
          </Small>
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' }}>
          <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: colors.primary }, level]} />
        </View>
      </Piece>
      {row(0.66, '4', withAlpha(colors.accent, 0.5), '70%')}
      {row(0.74, '5', withAlpha(colors.orange, 0.6), '54%')}
    </PhoneMock>
  );
}
