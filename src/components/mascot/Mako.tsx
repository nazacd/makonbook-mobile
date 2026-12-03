import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { useScheme } from '@/design/colors';
import { spring } from '@/design/motion';
import { fonts } from '@/design/typography';

// Mako the panda, SATMAKON's mascot: the web app's vector rig
// (components/mascot/Panda.tsx and its .pd-* styles) rebuilt for phones. The
// drawing and every pose are the web's; keep the two in step.
//
// He is drawn in a 240 × 250 space. The parts that move (arms, ears, lids,
// pupils, brows, the mouth, the effect) are each their own layer, placed by
// the same coordinates, so an emotion is a set of numbers and changing it
// blends from wherever he is.
//
// He moves when something happens and then rests: a change of emotion plays
// its motion for a few seconds and settles into the pose; between changes only
// his blink moves. On the web his loops run for ever because the browser
// animates them for free; on a phone every animated frame is work on the main
// thread (measured on an Android debug build: one endless loop held about a
// third of it), so nothing here repeats without end. With Reduce Motion on, or
// `still`, he takes the pose and doesn't move at all.

export type Emotion = 'idle' | 'happy' | 'greet' | 'celebrate' | 'surprised' | 'sad' | 'angry' | 'skeptical' | 'bored' | 'sleepy' | 'thinking' | 'love' | 'worried';
export const EMOTIONS: Emotion[] = ['idle', 'happy', 'greet', 'celebrate', 'surprised', 'sad', 'angry', 'skeptical', 'bored', 'sleepy', 'thinking', 'love', 'worried'];

/** What he wears: a blossom, a cap, a chinar leaf, a scarf. */
export type MakoSeason = 'spring' | 'summer' | 'autumn' | 'winter';

const W = 240;
const H = 250;
const INK = '#1f1d22';
const LINE = '#2b2930';

type Mouth = 'smile' | 'open' | 'o' | 'frown' | 'flat' | 'smirk' | 'wobble';
type Effect = 'tear' | 'sweat' | 'anger' | 'zzz' | 'q' | 'hearts' | 'sparkles';

// A pose: how far each lid has come down and turned, the brows, the arms'
// angles, where the pupils look and how large they are, the blush, one mouth
// (and its size) and one effect.
type Pose = {
  lidLy: number; lidLr: number; lidRy: number; lidRr: number; low: number;
  browLy: number; browLr: number; browRy: number; browRr: number;
  armL: number; armR: number; px: number; py: number; pupil: number; cheeks: number;
  mouth: Mouth; mouthScale: number; fx: Effect | null;
};

const REST: Pose = {
  lidLy: 0, lidLr: 0, lidRy: 0, lidRr: 0, low: 0,
  browLy: 0, browLr: 0, browRy: 0, browRr: 0,
  armL: 8, armR: -8, px: 0, py: 0, pupil: 1, cheeks: 0,
  mouth: 'smile', mouthScale: 1, fx: null,
};

const POSES: Record<Emotion, Pose> = {
  idle: REST,
  happy: { ...REST, browLy: -5, browRy: -5, low: -9, armL: 112, armR: -112, cheeks: 0.75, mouth: 'open' },
  greet: { ...REST, browLy: -5, browRy: -5, low: -6, armL: 18, armR: -138, cheeks: 0.55, mouth: 'open' },
  celebrate: { ...REST, browLy: -9, browRy: -9, low: -10, armL: 148, armR: -148, cheeks: 0.85, mouth: 'open', mouthScale: 1.08, fx: 'sparkles' },
  surprised: { ...REST, browLy: -12, browRy: -12, armL: 52, armR: -52, pupil: 0.86, mouth: 'o' },
  sad: { ...REST, lidLy: 18, lidLr: -15, lidRy: 18, lidRr: 15, browLy: 3, browLr: -17, browRy: 3, browRr: 17, armL: -4, armR: 4, py: 5, mouth: 'frown', fx: 'tear' },
  angry: { ...REST, lidLy: 22, lidLr: 18, lidRy: 22, lidRr: -18, browLy: 12, browLr: 24, browRy: 12, browRr: -24, armL: -22, armR: 22, mouth: 'flat', fx: 'anger' },
  skeptical: { ...REST, lidLy: 8, lidRy: 26, lidRr: -6, browLy: -11, browLr: -6, browRy: 6, browRr: 12, px: 5, mouth: 'smirk' },
  bored: { ...REST, lidLy: 30, lidRy: 30, browLy: 3, browRy: 3, px: -6, py: 2, armL: 0, armR: 0, mouth: 'flat', mouthScale: 0.8 },
  sleepy: { ...REST, lidLy: 40, lidRy: 40, py: 4, browLy: 3, browRy: 3, armL: 0, armR: 0, mouth: 'o', mouthScale: 0.6, fx: 'zzz' },
  thinking: { ...REST, browLy: -9, browLr: -5, px: 6, py: -6, armL: -6, mouth: 'smirk', mouthScale: 0.85, fx: 'q' },
  love: { ...REST, low: -12, browLy: -4, browRy: -4, cheeks: 1, armL: -18, armR: 18, fx: 'hearts' },
  worried: { ...REST, browLy: -4, browLr: -12, browRy: -4, browRr: 12, py: -2, armL: -10, armR: 10, mouth: 'wobble', fx: 'sweat' },
};

const NUMBERS = ['lidLy', 'lidLr', 'lidRy', 'lidRr', 'low', 'browLy', 'browLr', 'browRy', 'browRr', 'armL', 'armR', 'px', 'py', 'pupil', 'cheeks', 'mouthScale'] as const;

/** The pose part-way from one to another: where he is when a new emotion interrupts a change. */
function between(from: Pose, to: Pose, t: number): Pose {
  const pose = { ...to };
  for (const key of NUMBERS) pose[key] = from[key] + (to[key] - from[key]) * t;
  return pose;
}

function mix(a: number, b: number, t: number) {
  'worklet';
  return a + (b - a) * t;
}

/** Keeps a 0-to-1 progress inside its range, whatever the clock driving it does. */
function unit(value: number) {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

// A change of emotion overshoots a little and settles, like the web's.
const MORPH = spring(0.34, 0.62);
const SOFT = Easing.inOut(Easing.quad);
const UP = Easing.out(Easing.quad);
const DOWN = Easing.in(Easing.quad);

type Blend = { from: SharedValue<Pose>; to: SharedValue<Pose>; t: SharedValue<number> };

type MakoProps = {
  emotion?: Emotion;
  /** His width; he is a little taller than wide. */
  size?: number;
  season?: MakoSeason | null;
  /** Read by screen readers. Pass an empty string where he is only decoration. */
  label?: string;
  /** Holds the pose without moving or blinking: for rows of him, and wherever he is small. */
  still?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Mako({ emotion = 'idle', size = 104, season = null, label = 'Mako the panda', still = false, style }: MakoProps) {
  const k = size / W;
  const pose = POSES[emotion];
  const dark = useScheme() === 'dark';
  // On the dark canvas his black ears, arms and legs would vanish: a soft rim keeps their shape.
  const rim = dark ? { stroke: '#4a4850', strokeWidth: 2 } : null;
  const systemReduceMotion = useReducedMotion();
  const reduceMotion = systemReduceMotion || still;

  const from = useSharedValue<Pose>(POSES[emotion]);
  const to = useSharedValue<Pose>(POSES[emotion]);
  const t = useSharedValue(1);
  const blend: Blend = { from, to, t };

  // The whole body's movement, on top of the pose.
  const bodyX = useSharedValue(0);
  const bodyY = useSharedValue(0);
  const bodyTurn = useSharedValue(0);
  const bodyWide = useSharedValue(1);
  const bodyTall = useSharedValue(1);
  const wave = useSharedValue(0);
  const ears = useSharedValue(0);
  const blink = useSharedValue(0);
  // Effects: one value swings back and forth, the other runs through and starts again.
  const swing = useSharedValue(0);
  const fall = useSharedValue(0);

  useEffect(() => {
    from.set(between(from.get(), to.get(), t.get()));
    to.set(POSES[emotion]);
    t.set(0);
    t.set(withSpring(1, MORPH));

    const moving = [bodyX, bodyY, bodyTurn, bodyWide, bodyTall, wave, ears, swing, fall];
    moving.forEach(cancelAnimation);
    const settle = { duration: 200 };
    bodyX.set(withTiming(0, settle));
    bodyY.set(withTiming(0, settle));
    bodyTurn.set(withTiming(0, settle));
    bodyWide.set(withTiming(1, settle));
    bodyTall.set(withTiming(1, settle));
    wave.set(withTiming(0, settle));
    ears.set(withTiming(0, settle));
    if (reduceMotion) {
      // Still, with the effect (a tear, a "z") shown where it reads best.
      swing.set(0.5);
      fall.set(0.3);
      return;
    }

    // Back and forth a few times, then to rest.
    const sway = (value: SharedValue<number>, a: number, b: number, half: number, rest: number, swings = 4) =>
      value.set(
        withSequence(withTiming(a, { duration: 300 }), withRepeat(withTiming(b, { duration: half, easing: SOFT }), swings, true), withTiming(rest, { duration: 400, easing: SOFT })),
      );
    const hop = (height: number, total: number, times: number) =>
      bodyY.set(
        withRepeat(
          withSequence(withTiming(height, { duration: total * 0.35, easing: UP }), withTiming(0, { duration: total * 0.35, easing: DOWN }), withTiming(0, { duration: total * 0.3 })),
          times,
        ),
      );
    // The effect swings a few times and stops half-way, where it reads best.
    const swingFor = (half: number, swings = 6) => {
      swing.set(0);
      swing.set(withSequence(withRepeat(withTiming(1, { duration: half, easing: SOFT }), swings, true), withTiming(0.5, { duration: half / 2, easing: SOFT })));
    };
    // The effect falls (or drifts up) a few times and stays where it shows.
    const fallFor = (whole: number, times = 3) => {
      fall.set(0);
      fall.set(withSequence(withRepeat(withTiming(1, { duration: whole, easing: DOWN }), times, false), withTiming(0, { duration: 0 }), withTiming(0.3, { duration: whole * 0.3 })));
    };

    switch (emotion) {
      case 'idle': // one breath
        bodyWide.set(withRepeat(withTiming(1.012, { duration: 1400, easing: SOFT }), 2, true));
        bodyTall.set(withRepeat(withTiming(0.985, { duration: 1400, easing: SOFT }), 2, true));
        break;
      case 'happy':
        hop(-12, 900, 2);
        break;
      case 'greet':
        hop(-12, 1100, 1);
        wave.set(20);
        wave.set(withSequence(withRepeat(withTiming(-20, { duration: 520, easing: SOFT }), 7, true), withTiming(0, { duration: 300, easing: SOFT })));
        break;
      case 'celebrate':
        bodyY.set(
          withRepeat(
            withSequence(withTiming(0, { duration: 93 }), withTiming(-30, { duration: 217, easing: UP }), withTiming(0, { duration: 217, easing: DOWN }), withTiming(0, { duration: 93 })),
            3,
          ),
        );
        bodyTall.set(
          withRepeat(withSequence(withTiming(0.9, { duration: 93 }), withTiming(1.08, { duration: 217 }), withTiming(0.94, { duration: 217 }), withTiming(1, { duration: 93 })), 3),
        );
        swingFor(600);
        break;
      case 'surprised':
        bodyY.set(withSequence(withTiming(-14, { duration: 168, easing: UP }), withTiming(0, { duration: 252, easing: DOWN })));
        ears.set(withSequence(withTiming(-12, { duration: 168 }), withTiming(8, { duration: 126 }), withTiming(0, { duration: 126 })));
        break;
      case 'sad':
        sway(bodyY, 4, 6, 1800, 4, 2);
        fallFor(2600);
        break;
      case 'angry':
        bodyX.set(withRepeat(withSequence(withTiming(-4, { duration: 90 }), withTiming(4, { duration: 180 }), withTiming(0, { duration: 90 })), 3));
        bodyTurn.set(withRepeat(withSequence(withTiming(-1.5, { duration: 90 }), withTiming(1.5, { duration: 180 }), withTiming(0, { duration: 90 })), 3));
        swingFor(500);
        break;
      case 'skeptical':
        sway(bodyTurn, -5, -1, 2400, -3, 2);
        break;
      case 'thinking':
        sway(bodyTurn, -5, -1, 2800, -3, 2);
        swingFor(1800, 4);
        break;
      case 'bored':
        sway(bodyTurn, -2.5, 2.5, 2500, 0, 2);
        break;
      case 'love':
        sway(bodyTurn, -2.5, 2.5, 1200, 0);
        swingFor(1400, 4);
        break;
      case 'sleepy':
        sway(bodyTurn, -3, 4, 1700, -2, 2);
        sway(bodyY, 2, 5, 1700, 3, 2);
        fallFor(2800);
        break;
      case 'worried':
        bodyX.set(withRepeat(withTiming(1.5, { duration: 60 }), 8, true));
        fallFor(2200);
        break;
    }
  }, [emotion, reduceMotion, from, to, t, bodyX, bodyY, bodyTurn, bodyWide, bodyTall, wave, ears, swing, fall]);

  // Blinking: every few seconds, now and then twice. Asleep, his eyes are shut already.
  useEffect(() => {
    if (reduceMotion || emotion === 'sleepy') return;
    let timer: ReturnType<typeof setTimeout>;
    let second: ReturnType<typeof setTimeout>;
    const once = () => blink.set(withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 90 })));
    const schedule = () => {
      timer = setTimeout(() => {
        once();
        if (Math.random() < 0.22) second = setTimeout(once, 260);
        schedule();
      }, 2400 + Math.random() * 3800);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      clearTimeout(second);
    };
  }, [blink, emotion, reduceMotion]);

  const body = useAnimatedStyle(() => ({
    transform: [
      { translateX: bodyX.value * k },
      { translateY: bodyY.value * k },
      { rotate: `${bodyTurn.value}deg` },
      { scaleX: bodyWide.value },
      { scaleY: bodyTall.value },
    ],
  }));
  const armL = useAnimatedStyle(() => ({ transform: [{ rotate: `${mix(from.value.armL, to.value.armL, t.value)}deg` }] }));
  const armR = useAnimatedStyle(() => ({ transform: [{ rotate: `${mix(from.value.armR, to.value.armR, t.value) + wave.value}deg` }] }));
  const ear = useAnimatedStyle(() => ({ transform: [{ rotate: `${ears.value}deg` }, { scale: 1 + Math.abs(ears.value) * 0.005 }] }));
  const pupil = useAnimatedStyle(() => ({
    transform: [
      { translateX: mix(from.value.px, to.value.px, t.value) * k },
      { translateY: mix(from.value.py, to.value.py, t.value) * k },
      { scale: mix(from.value.pupil, to.value.pupil, t.value) },
    ],
  }));
  // A blink brings both lids straight down over the eye, whatever the pose.
  const lidL = useAnimatedStyle(() => ({
    transform: [
      { translateY: mix(mix(from.value.lidLy, to.value.lidLy, t.value), 56, unit(blink.value)) * k },
      { rotate: `${mix(mix(from.value.lidLr, to.value.lidLr, t.value), 0, unit(blink.value))}deg` },
    ],
  }));
  const lidR = useAnimatedStyle(() => ({
    transform: [
      { translateY: mix(mix(from.value.lidRy, to.value.lidRy, t.value), 56, unit(blink.value)) * k },
      { rotate: `${mix(mix(from.value.lidRr, to.value.lidRr, t.value), 0, unit(blink.value))}deg` },
    ],
  }));
  const low = useAnimatedStyle(() => ({ transform: [{ translateY: mix(from.value.low, to.value.low, t.value) * k }] }));
  const browL = useAnimatedStyle(() => ({
    transform: [{ translateY: mix(from.value.browLy, to.value.browLy, t.value) * k }, { rotate: `${mix(from.value.browLr, to.value.browLr, t.value)}deg` }],
  }));
  const browR = useAnimatedStyle(() => ({
    transform: [{ translateY: mix(from.value.browRy, to.value.browRy, t.value) * k }, { rotate: `${mix(from.value.browRr, to.value.browRr, t.value)}deg` }],
  }));
  const cheeks = useAnimatedStyle(() => ({ opacity: unit(mix(from.value.cheeks, to.value.cheeks, t.value)) }));

  const lidStyle = { backgroundColor: '#55525a', borderWidth: 3 * k, borderColor: LINE };

  return (
    <View
      accessible={!!label}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={!label}
      style={[{ width: size, height: H * k }, style]}>
      <Part k={k} box={[52, 228, 136, 20]}>
        <Ellipse cx={120} cy={238} rx={64} ry={7} fill={dark ? 'rgba(0,0,0,0.42)' : 'rgba(20,12,34,0.16)'} />
      </Part>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: H * k, transformOrigin: [120 * k, 236 * k, 0] }, body]}>
        <Part k={k} box={[74, 194, 92, 41]}>
          <Path d="M76 196H108V226Q108 233 101 233H83Q76 233 76 226Z" fill={INK} {...rim} />
          <Path d="M132 196H164V226Q164 233 157 233H139Q132 233 132 226Z" fill={INK} {...rim} />
        </Part>
        <Part k={k} box={[6, 118, 52, 70]} origin={[44, 136]} style={armL}>
          <Path d="M44 128C24 122 8 142 12 164C15 180 32 184 42 174C50 164 54 140 44 128Z" fill={INK} {...rim} />
        </Part>
        <Part k={k} box={[182, 118, 52, 70]} origin={[196, 136]} style={armR}>
          <Path d="M196 128C216 122 232 142 228 164C225 180 208 184 198 174C190 164 186 140 196 128Z" fill={INK} {...rim} />
        </Part>
        <Part k={k} box={[24, 32, 56, 56]} origin={[52, 82]} style={ear}>
          <Circle cx={52} cy={60} r={27} fill={INK} {...rim} />
          <Circle cx={55} cy={63} r={15} fill="#4a4850" />
        </Part>
        <Part k={k} box={[160, 32, 56, 56]} origin={[188, 82]} style={ear}>
          <Circle cx={188} cy={60} r={27} fill={INK} {...rim} />
          <Circle cx={185} cy={63} r={15} fill="#4a4850" />
        </Part>

        {/* Everything that never moves on its own: the tuft, the head, the eye patches, the belly, the eyes' whites, the nose. */}
        <Svg pointerEvents="none" width={size} height={H * k} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            <ClipPath id="makoBody">
              <Ellipse cx={120} cy={132} rx={88} ry={90} />
            </ClipPath>
            <LinearGradient id="makoBelly" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#c9c9ce" />
              <Stop offset="1" stopColor="#a7a7ad" />
            </LinearGradient>
            <RadialGradient id="makoFace" cx="45%" cy="35%" r="70%">
              <Stop offset="0" stopColor="#ffffff" />
              <Stop offset="1" stopColor="#ececef" />
            </RadialGradient>
          </Defs>
          <Path d="M102 48C102 32 108 18 117 8C118 20 123 22 128 15C129 26 135 28 142 23C139 33 137 42 136 50Z" fill="#f7f7f9" stroke="#d6d6dd" strokeWidth={2.5} strokeLinejoin="round" />
          <Ellipse cx={120} cy={132} rx={88} ry={90} fill="url(#makoFace)" stroke="#dcdce3" strokeWidth={2} />
          <G clipPath="url(#makoBody)">
            <Path d="M22 86C38 64 84 58 104 76C118 89 117 128 107 147C90 158 48 158 22 152Z" fill={INK} />
            <Path d="M218 86C202 64 156 58 136 76C122 89 123 128 133 147C150 158 192 158 218 152Z" fill={INK} />
            <Ellipse cx={120} cy={212} rx={66} ry={38} fill="url(#makoBelly)" />
          </G>
          <Circle cx={80} cy={112} r={27.5} fill={INK} />
          <Circle cx={80} cy={112} r={25.5} fill="#ffffff" />
          <Circle cx={160} cy={112} r={27.5} fill={INK} />
          <Circle cx={160} cy={112} r={25.5} fill="#ffffff" />
          <Path d="M111 127C111 121 129 121 129 127C129 133 123 138 120 138C117 138 111 133 111 127Z" fill={LINE} />
          <Path d="M120 138V146" stroke={LINE} strokeWidth={2.4} strokeLinecap="round" />
        </Svg>

        <Part k={k} box={[54, 157, 132, 14]} style={cheeks}>
          <Ellipse cx={66} cy={164} rx={11} ry={6} fill="#ff8fab" />
          <Ellipse cx={174} cy={164} rx={11} ry={6} fill="#ff8fab" />
        </Part>

        {/* Each eye is a round window: the pupil and the lids move behind it. */}
        {([80, 160] as const).map((cx) => {
          const left = cx === 80;
          const corner: [number, number] = [cx - 25.5, 86.5];
          return (
            <View
              key={cx}
              pointerEvents="none"
              style={{ position: 'absolute', left: corner[0] * k, top: corner[1] * k, width: 51 * k, height: 51 * k, borderRadius: 25.5 * k, overflow: 'hidden' }}>
              <Part k={k} box={[cx - 17, 95, 36, 36]} offset={corner} style={pupil}>
                <Circle cx={cx + 1} cy={113} r={17} fill="#141216" />
                <Circle cx={cx + 7} cy={105} r={6} fill="#ffffff" />
                <Circle cx={cx - 5} cy={120} r={2.4} fill="#ffffff" />
              </Part>
              <Animated.View
                style={[
                  { position: 'absolute', left: (cx - 36 - corner[0]) * k, top: (22 - corner[1]) * k, width: 72 * k, height: 62 * k, transformOrigin: [36 * k, 90 * k, 0] },
                  lidStyle,
                  left ? lidL : lidR,
                ]}
              />
              <Animated.View style={[{ position: 'absolute', left: (cx - 36 - corner[0]) * k, top: (139 - corner[1]) * k, width: 72 * k, height: 30 * k }, lidStyle, low]} />
            </View>
          );
        })}

        <Part k={k} box={[55, 55, 49, 24]} style={browL}>
          <Path d="M62 72C70 63 86 61 97 66" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
        </Part>
        <Part k={k} box={[136, 55, 49, 24]} style={browR}>
          <Path d="M178 72C170 63 154 61 143 66" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
        </Part>

        {/* Keyed by the mouth, so a new one grows in from small. */}
        <Face key={pose.mouth} k={k} blend={blend} mouth={pose.mouth} />

        {season && (
          <Svg pointerEvents="none" width={size} height={H * k} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
            <Accessory season={season} />
          </Svg>
        )}
      </Animated.View>

      {pose.fx && <Flourish key={pose.fx} k={k} blend={blend} fx={pose.fx} swing={swing} fall={fall} />}
    </View>
  );
}

const NOWHERE: [number, number] = [0, 0];

// One layer of the drawing: a box in his 240 × 250 space, holding the shapes
// that fall inside it. Turning and scaling happen around `origin` (the box's
// centre unless given), in the same coordinates.
function Part({
  k,
  box,
  origin,
  offset = NOWHERE,
  style,
  children,
}: {
  k: number;
  box: [number, number, number, number];
  origin?: [number, number];
  /** The corner of the window this layer sits inside (the eyes). */
  offset?: [number, number];
  style?: ComponentProps<typeof Animated.View>['style'];
  children: ReactNode;
}) {
  const [x, y, w, h] = box;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', left: (x - offset[0]) * k, top: (y - offset[1]) * k, width: w * k, height: h * k },
        origin && { transformOrigin: [(origin[0] - x) * k, (origin[1] - y) * k, 0] },
        style,
      ]}>
      <Svg width={w * k} height={h * k} viewBox={`${x} ${y} ${w} ${h}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

// The mouth of the pose he is in. One is drawn at a time; a new one grows in
// from small as the pose blends.
function Face({ k, blend, mouth }: { k: number; blend: Blend; mouth: Mouth }) {
  const { from, to, t } = blend;
  const style = useAnimatedStyle(() => {
    const was = from.value.mouth === mouth;
    return {
      opacity: was ? 1 : unit(t.value * 1.6),
      transform: [{ scale: mix(was ? from.value.mouthScale : 0.55, to.value.mouthScale, t.value) }],
    };
  });
  return (
    <Part k={k} box={[100, 144, 40, 36]} style={style}>
      {mouth === 'open' && (
        <>
          <Path d="M105 152C105 149 135 149 135 152C135 167 128 175 120 175C112 175 105 167 105 152Z" fill="#8f1d2c" />
          <Path d="M111 168C114 161 126 161 129 168C126 173 123 175 120 175C117 175 114 173 111 168Z" fill="#e05a6d" />
        </>
      )}
      {mouth === 'o' && (
        <>
          <Ellipse cx={120} cy={161} rx={8} ry={10.5} fill="#8f1d2c" />
          <Ellipse cx={120} cy={166} rx={5.5} ry={4} fill="#e05a6d" />
        </>
      )}
      {mouth === 'smile' && <Path d="M109 154C113 163 127 163 131 154" fill="none" stroke={LINE} strokeWidth={3.2} strokeLinecap="round" />}
      {mouth === 'frown' && <Path d="M109 163C113 154 127 154 131 163" fill="none" stroke={LINE} strokeWidth={3.2} strokeLinecap="round" />}
      {mouth === 'flat' && <Path d="M107 160C114 157 126 157 133 159" fill="none" stroke={LINE} strokeWidth={3.2} strokeLinecap="round" />}
      {mouth === 'smirk' && <Path d="M110 161C117 160 125 158 131 153" fill="none" stroke={LINE} strokeWidth={3.2} strokeLinecap="round" />}
      {mouth === 'wobble' && <Path d="M107 160Q111 155 115 160T123 160T131 160" fill="none" stroke={LINE} strokeWidth={3} strokeLinecap="round" />}
    </Part>
  );
}

const FX_BOX: Record<Effect, [number, number, number, number]> = {
  tear: [86, 136, 20, 28],
  sweat: [188, 56, 24, 33],
  anger: [190, 16, 32, 42],
  zzz: [184, 0, 50, 50],
  q: [188, 6, 36, 46],
  hearts: [20, 15, 194, 41],
  sparkles: [4, 14, 224, 102],
};

// What the emotion adds around him: a tear, a drop of sweat, an anger mark,
// z's, a question mark, hearts, sparkles. One at a time, like the mouth.
function Flourish({ k, blend, fx, swing, fall }: { k: number; blend: Blend; fx: Effect; swing: SharedValue<number>; fall: SharedValue<number> }) {
  const { from, t } = blend;
  const style = useAnimatedStyle(() => {
    const shown = from.value.fx === fx ? 1 : unit(t.value * 1.6);
    const f = unit(fall.value);
    const s = unit(swing.value);
    if (fx === 'tear' || fx === 'sweat') {
      return { opacity: shown * (f < 0.2 ? f / 0.2 : (1 - f) / 0.8), transform: [{ translateY: mix(-6, 26, f) * k }] };
    }
    if (fx === 'zzz') {
      return { opacity: shown * (f < 0.3 ? f / 0.3 : (1 - f) / 0.7), transform: [{ translateX: mix(0, 8, f) * k }, { translateY: mix(6, -10, f) * k }] };
    }
    if (fx === 'anger') return { opacity: shown, transform: [{ scale: mix(0.85, 1.12, s) }] };
    if (fx === 'sparkles') return { opacity: shown, transform: [{ scale: mix(0.7, 1.15, s) }, { rotate: `${mix(0, 20, s)}deg` }] };
    return { opacity: shown, transform: [{ translateY: mix(2, -6, s) * k }] };
  });
  return (
    <Part k={k} box={FX_BOX[fx]} style={style}>
      {fx === 'tear' && <Path d="M96 140C96 140 90 150 90 154C90 158 93 160 96 160C99 160 102 158 102 154C102 150 96 140 96 140Z" fill="#7cc4ff" />}
      {fx === 'sweat' && <Path d="M200 60C200 60 192 72 192 77C192 82 196 85 200 85C204 85 208 82 208 77C208 72 200 60 200 60Z" fill="#9fd6ff" />}
      {fx === 'anger' && (
        <G stroke="#e03131" strokeWidth={5} strokeLinecap="round" fill="none">
          <Path d="M196 30C202 34 202 40 196 44" />
          <Path d="M216 30C210 34 210 40 216 44" />
          <Path d="M200 26C204 20 208 20 212 26" />
          <Path d="M200 48C204 54 208 54 212 48" />
        </G>
      )}
      {fx === 'zzz' && (
        <G fill="#7c6cf0" fontFamily={fonts.extraBold}>
          <SvgText x={190} y={44} fontSize={22}>
            z
          </SvgText>
          <SvgText x={206} y={26} fontSize={16}>
            z
          </SvgText>
          <SvgText x={218} y={12} fontSize={12}>
            z
          </SvgText>
        </G>
      )}
      {fx === 'q' && (
        <SvgText x={196} y={44} fontSize={40} fontFamily={fonts.extraBold} fill="#7c6cf0">
          ?
        </SvgText>
      )}
      {fx === 'hearts' && (
        <G fill="#ff4d6d">
          <Path d="M24 40C24 34 32 32 34 38C36 32 44 34 44 40C44 46 34 52 34 52C34 52 24 46 24 40Z" />
          <Path d="M196 24C196 20 201 19 203 23C205 19 210 20 210 24C210 28 203 32 203 32C203 32 196 28 196 24Z" />
        </G>
      )}
      {fx === 'sparkles' && (
        <G fill="#ffc53d">
          <Path d="M22 70L26 80L36 84L26 88L22 98L18 88L8 84L18 80Z" />
          <Path d="M214 92L217 99L224 102L217 105L214 112L211 105L204 102L211 99Z" />
          <Path d="M200 18L202 23L207 25L202 27L200 32L198 27L193 25L198 23Z" />
        </G>
      )}
    </Part>
  );
}

// What he wears for the season, drawn over him in the same coordinates.
function Accessory({ season }: { season: MakoSeason }) {
  if (season === 'spring') {
    return (
      <G transform="translate(196 44)">
        <G fill="#fbb6ce">
          {[0, 72, 144, 216, 288].map((turn) => (
            <Ellipse key={turn} cy={-9} rx={7} ry={9.5} transform={`rotate(${turn})`} />
          ))}
        </G>
        <Circle r={4} fill="#c2255c" />
        <Path d="M-14 12C-8 8 -2 8 2 12C-2 16 -8 16 -14 12Z" fill="#69b34c" />
      </G>
    );
  }
  if (season === 'summer') {
    return (
      <G>
        <Path d="M78 46L84 22C100 14 140 14 156 22L162 46C140 40 100 40 78 46Z" fill={INK} />
        <Path d="M84 22C100 14 140 14 156 22L150 30C136 25 104 25 90 30Z" fill="#2c2a30" />
        <G fill="#ffffff">
          <Path d="M98 38C92 32 96 26 102 28C100 32 102 35 98 38Z" />
          <Path d="M142 38C148 32 144 26 138 28C140 32 138 35 142 38Z" />
          <Path d="M120 36C114 30 116 24 120 22C124 24 126 30 120 36Z" />
        </G>
        <Path d="M78 46C100 40 140 40 162 46" fill="none" stroke="#ffffff" strokeWidth={1.6} strokeDasharray="3 3" />
      </G>
    );
  }
  if (season === 'autumn') {
    return (
      <G transform="translate(150 20) rotate(24) scale(.42) translate(-50 -50)">
        <Path d="M50 94L48 75C40 79 28 81 17 78L24 68C13 64 5 56 3 47L16 47C11 39 11 29 15 20C24 27 30 31 34 34L31 17C38 21 43 13 50 3C57 13 62 21 69 17L66 34C70 31 76 27 85 20C89 29 89 39 84 47L97 47C95 56 87 64 76 68L83 78C72 81 60 79 52 75L50 94Z" fill="#e76f51" />
        <Path d="M50 90L50 14M50 62L18 26M50 62L82 26" stroke="#9c3d1d" strokeWidth={3} fill="none" />
      </G>
    );
  }
  return (
    <G>
      <Path d="M44 180C70 194 170 194 196 180L200 196C172 212 68 212 40 196Z" fill="#d62839" />
      <G fill="#ffffff" opacity={0.9}>
        {[64, 92, 120, 148, 176].map((x, i) => (
          <Rect key={x} x={x} y={[188, 191, 192, 191, 188][i]} width={8} height={15} rx={2} />
        ))}
      </G>
      <Path d="M168 196L178 230L162 232L156 200Z" fill="#b51d2e" />
      <Path d="M162 232L160 238M168 231L167 238M174 230L175 237" stroke="#b51d2e" strokeWidth={2.4} strokeLinecap="round" />
    </G>
  );
}
