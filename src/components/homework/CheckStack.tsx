import { Check, NotebookPen, SkipForward, Smartphone, Undo2, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useEffectEvent, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Avatar } from '@/components/Avatar';
import { CHIP_TONE } from '@/components/Chip.types';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { project, springs } from '@/design/motion';
import { apiUrl } from '@/lib/api/client';
import type { HomeworkCard } from '@/lib/homework/marks';

import { glanceOf, nameOf } from './words';

// The stack of students in a homework check: the card on top goes right for
// done, left for not done, by a swipe or by the two large buttons (the same
// thing, so nobody has to swipe), and Return brings the last one back the way
// it went. A card follows the finger and flies on with its speed; the next
// one is live at once, so a fast hand never waits for an animation. Under
// Reduce Motion a card fades instead of flying.

/** A card on its way out: kept drawn until it is off the screen. */
type Leaving = { card: HomeworkCard; done: boolean; x: number; y: number; speed: number };

/** Called from the gesture, which runs on the UI thread. */
const tick = () => haptics.selection();

const TILT = 9; // degrees at a card's width away

export function CheckStack({ cards, last, onMark, onReturn, onSkip }: { /** The students to go through, the one on top first. */ cards: HomeworkCard[]; /** The last mark: whose Return takes back. */ last: { card: HomeworkCard; done: boolean } | null; onMark: (client: number, done: boolean) => void; onReturn: (client: number) => void; /** This student later: absent, or still looking for the notebook. */ onSkip: (client: number) => void }) {
  const colors = useColors();
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  const [back, setBack] = useState<{ client: number; done: boolean } | null>(null);
  const top = cards[0];

  const go = (card: HomeworkCard, done: boolean, x = 0, y = 0, speed = 0) => {
    if (done) haptics.success();
    else haptics.error();
    setBack(null);
    setLeaving((l) => [...l.filter((o) => o.card.client_id !== card.client_id), { card, done, x, y, speed }]);
    onMark(card.client_id, done);
  };
  const takeBack = () => {
    if (!last) return;
    haptics.selection();
    setLeaving((l) => l.filter((o) => o.card.client_id !== last.card.client_id));
    setBack({ client: last.card.client_id, done: last.done });
    onReturn(last.card.client_id);
  };
  const gone = (client: number) => setLeaving((l) => l.filter((o) => o.card.client_id !== client));

  const out = new Set(leaving.map((l) => l.card.client_id));
  const waiting = cards.filter((c) => !out.has(c.client_id));
  // From the back to the front: the next one, the one on top, then those on their way out.
  const drawn: { card: HomeworkCard; place: 'behind' | 'top' | 'leaving'; leaving?: Leaving }[] = [
    ...(waiting[1] ? [{ card: waiting[1], place: 'behind' as const }] : []),
    ...(waiting[0] ? [{ card: waiting[0], place: 'top' as const }] : []),
    ...leaving.map((l) => ({ card: l.card, place: 'leaving' as const, leaving: l })),
  ];

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, marginHorizontal: 20, marginTop: 8, marginBottom: 14 }}>
        {drawn.map((d) => (
          <SwipeCard key={d.card.client_id} card={d.card} place={d.place} leaving={d.leaving} back={back?.client === d.card.client_id ? back.done : null} onSwipe={(done, x, y, speed) => go(d.card, done, x, y, speed)} onGone={() => gone(d.card.client_id)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 10, paddingHorizontal: 16 }}>
        <MarkButton done={false} name={top ? nameOf(top) : ''} disabled={!top} onPress={() => top && go(top, false)} />
        <Pressable
          onPress={takeBack}
          disabled={!last}
          accessibilityRole="button"
          accessibilityLabel={last ? `Take back the last mark: ${nameOf(last.card)}, ${last.done ? 'done' : 'not done'}` : 'Take back the last mark'}
          accessibilityState={{ disabled: !last }}
          style={({ pressed }) => ({ width: 64, minHeight: 76, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: pressed ? colors.line : colors.surface2, opacity: last ? 1 : 0.4 })}>
          <Icon as={Undo2} size={24} color={colors.ink} />
          <Text variant="caption" maxFontSizeMultiplier={1.2} style={{ color: colors.ink2 }}>
            Return
          </Text>
        </Pressable>
        <MarkButton done name={top ? nameOf(top) : ''} disabled={!top} onPress={() => top && go(top, true)} />
      </View>
      <Pressable
        onPress={() => top && onSkip(top.client_id)}
        disabled={!top}
        accessibilityRole="button"
        accessibilityLabel={top ? `Leave ${nameOf(top)} for later` : 'Leave for later'}
        style={({ pressed }) => ({ alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, marginTop: 4, opacity: pressed ? 0.6 : 1 })}>
        <Icon as={SkipForward} size={16} color={colors.ink2} />
        <Text variant="subhead" weight="semiBold" style={{ color: colors.ink2 }}>
          Not here yet, leave for later
        </Text>
      </Pressable>
    </View>
  );
}

function MarkButton({ done, name, disabled, onPress }: { done: boolean; name: string; disabled: boolean; onPress: () => void }) {
  const colors = useColors();
  const edge = done ? colors.good : colors.bad;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${done ? 'Done' : 'Not done'}${name ? `: ${name}` : ''}`}
      style={({ pressed }) => ({ flex: 1, minHeight: 76, borderRadius: 20, borderWidth: 2, borderColor: edge, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: done ? colors.goodTint : colors.badTint, transform: [{ scale: pressed ? 0.97 : 1 }], opacity: disabled ? 0.5 : 1 })}>
      <Icon as={done ? Check : X} size={28} color={edge} strokeWidth={3} />
      <Text variant="headline" maxFontSizeMultiplier={1.3} style={{ color: edge }}>
        {done ? 'Done' : 'Not done'}
      </Text>
    </Pressable>
  );
}

const GLANCE_ICON: Record<string, LucideIcon> = { good: Check, watch: Smartphone, bad: X, neutral: NotebookPen };

function SwipeCard({ card, place, leaving, back, onSwipe, onGone }: { card: HomeworkCard; place: 'behind' | 'top' | 'leaving'; leaving?: Leaving; /** It was just taken back: from the side its mark had sent it to. */ back: boolean | null; onSwipe: (done: boolean, x: number, y: number, speed: number) => void; onGone: () => void }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const x = useSharedValue(leaving ? leaving.x : back == null || still ? 0 : (back ? 1 : -1) * width * 1.2);
  const y = useSharedValue(leaving?.y ?? 0);
  const depth = useSharedValue(place === 'behind' ? 1 : 0);
  const shown = useSharedValue(1);
  const armed = useSharedValue(false);
  const limit = Math.min(130, width * 0.3);

  const settle = useEffectEvent(() => {
    if (leaving) {
      // However it ends (interrupted too), it is taken off the stack: a card never stays over the next one.
      if (still) return shown.set(withTiming(0, { duration: 160 }, () => scheduleOnRN(onGone)));
      const to = (leaving.done ? 1 : -1) * width * 1.35;
      return x.set(withSpring(to, { ...springs.default, velocity: leaving.speed, overshootClamping: true }, () => scheduleOnRN(onGone)));
    }
    shown.set(withTiming(1, { duration: 120 }));
    x.set(withSpring(0, springs.momentum));
    y.set(withSpring(0, springs.momentum));
  });
  // Out when it is marked; back to the middle when it comes back, even from halfway out.
  const out = leaving != null;
  useEffect(() => settle(), [out]);
  useEffect(() => depth.set(withSpring(place === 'behind' ? 1 : 0, springs.default)), [place, depth]);

  const pan = Gesture.Pan()
    .enabled(place === 'top')
    .activeOffsetX([-12, 12])
    .failOffsetY([-28, 28])
    .onUpdate((e) => {
      x.set(e.translationX);
      y.set(e.translationY * 0.2);
      const past = Math.abs(e.translationX) > limit;
      if (past !== armed.get()) {
        armed.set(past);
        // Let go now and it counts.
        if (past) scheduleOnRN(tick);
      }
    })
    .onFinalize((e, ok) => {
      armed.set(false);
      const at = x.get();
      const to = at + project(e.velocityX, 0.99);
      if (ok && Math.abs(to) > limit && to * at > 0) scheduleOnRN(onSwipe, to > 0, at, y.get(), e.velocityX);
      else {
        x.set(withSpring(0, springs.momentum));
        y.set(withSpring(0, springs.momentum));
      }
    });

  const body = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateX: x.value }, { translateY: y.value + depth.value * 14 }, { rotate: `${(x.value / width) * TILT}deg` }, { scale: 1 - depth.value * 0.05 }],
  }));
  const right = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, limit], [0, 1], 'clamp') }));
  const left = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-limit, 0], [1, 0], 'clamp') }));

  const g = glanceOf(card);
  const tone = CHIP_TONE[g.tone];
  const name = nameOf(card);
  const live = place === 'top';
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        pointerEvents={live ? 'auto' : 'none'}
        accessibilityElementsHidden={!live}
        importantForAccessibility={live ? 'auto' : 'no-hide-descendants'}
        aria-hidden={!live}
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 28, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden', boxShadow: '0 8px 24px rgba(16, 19, 26, 0.10)' }, body]}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 14 }}
          showsVerticalScrollIndicator={false}
          accessible
          accessibilityLabel={`${name}. ${[g.title, g.hint, ...g.lines.map((l) => `${l.lesson}: ${l.text}`)].filter(Boolean).join('. ')}`}
          accessibilityActions={[
            { name: 'done', label: 'Done' },
            { name: 'not_done', label: 'Not done' },
          ]}
          onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'done' || e.nativeEvent.actionName === 'not_done') && onSwipe(e.nativeEvent.actionName === 'done', 0, 0, 0)}>
          <Avatar kind="teacher" firstName={card.first_name} lastName={card.last_name} id={card.client_id} photoUrl={apiUrl(card.photo_url)} size={112} />
          <Text variant="title" numberOfLines={3} maxFontSizeMultiplier={1.4} style={{ color: colors.ink, textAlign: 'center' }}>
            {name}
          </Text>
          <View style={{ alignSelf: 'stretch', borderRadius: 18, backgroundColor: colors[tone.bg], padding: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Icon as={GLANCE_ICON[g.tone]!} size={20} color={colors[tone.fg]} strokeWidth={2.6} />
              <Text variant="title3" maxFontSizeMultiplier={1.4} style={{ color: g.tone === 'neutral' ? colors.ink : colors[tone.fg], flexShrink: 1 }}>
                {g.title}
              </Text>
            </View>
            {g.hint && (
              <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center' }}>
                {g.hint}
              </Text>
            )}
            {g.lines.map((l) => (
              <View key={l.lesson} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 6 }}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {l.lesson}:
                </Text>
                <Text variant="subhead" style={{ color: colors.ink }}>
                  {l.text}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
        <Stamp done style={right} />
        <Stamp done={false} style={left} />
      </Animated.View>
    </GestureDetector>
  );
}

/** What letting go would say: the card's edge and a stamp turn green or red as it moves. */
function Stamp({ done, style }: { done: boolean; style: object }) {
  const colors = useColors();
  const c = done ? colors.good : colors.bad;
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 27, borderWidth: 4, borderColor: c }, style]}>
      <View style={{ position: 'absolute', top: 16, [done ? 'left' : 'right']: 16, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: done ? colors.goodTint : colors.badTint }}>
        <Icon as={done ? Check : X} size={20} color={c} strokeWidth={3} />
        <Text variant="title3" maxFontSizeMultiplier={1.2} style={{ color: c }}>
          {done ? 'Done' : 'Not done'}
        </Text>
      </View>
    </Animated.View>
  );
}
