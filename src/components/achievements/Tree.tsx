import { Image } from 'expo-image';
import { LocateFixed } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors, useScheme } from '@/design/colors';
import { achievementFrames, achievementPit } from '@/design/assets';
import type { Gamification } from '@/lib/api/gamification';
import { CATALOGUE, iconOf, type Entry } from '@/lib/gamification/catalogue';

import { AchievementSlab, type Achievement } from './List';
import { Badge, type FrameShape } from './Slab';

// The achievements as a tree, the old games' way (the web's Tree): a pit of
// rock that slides sideways, each achievement in its frame over it, hanging
// from the one before, with elbowed arrows. Three states: earned (a grey
// frame, the arrow bright), next (its parent is earned: a ring of light, so
// the eye finds what to do), and further off (sunk into the rock). One being
// worked on shows a small bar under its frame; secrets keep their sack shut.
// Pressing a frame shows its slab under the pit. The page scrolls the tree
// up and down; the pit itself only sideways.

const CELL = 80; // grid pitch
const NODE = 52; // a frame's size
const PAD = 40; // around the tree
const COLS = Math.max(...CATALOGUE.map((n) => n.col)) + 1;
const ROWS = Math.max(...CATALOGUE.map((n) => n.row)) + 1;
const W = PAD * 2 + (COLS - 1) * CELL + NODE;
const H = PAD * 2 + (ROWS - 1) * CELL + NODE;
// The pit's picture is 1200 × 750; it is laid side by side at the tree's height.
const TILE = Math.round((H * 1200) / 750);
const at = (n: Entry) => ({ x: PAD + n.col * CELL + NODE / 2, y: PAD + n.row * CELL + NODE / 2 });

const HEAD: Record<FrameShape, string> = { advancement: 'Achievement', goal: 'Goal', challenge: 'Challenge' };

// An elbow from the parent to the child, with a head at the child.
function arrow(p: { x: number; y: number }, c: { x: number; y: number }) {
  const half = NODE / 2;
  if (p.y === c.y) {
    const dir = Math.sign(c.x - p.x);
    const end = c.x - dir * (half + 3);
    return { d: `M${p.x + dir * half} ${p.y}H${end}`, head: head(end, c.y, dir, 0) };
  }
  if (p.x === c.x) {
    const dir = Math.sign(c.y - p.y);
    const end = c.y - dir * (half + 3);
    return { d: `M${p.x} ${p.y + dir * half}V${end}`, head: head(c.x, end, 0, dir) };
  }
  // out of the parent sideways, then down or up, then into the child sideways
  const dx = Math.sign(c.x - p.x);
  const midX = (p.x + c.x) / 2;
  const end = c.x - dx * (half + 3);
  return { d: `M${p.x + dx * half} ${p.y}H${midX}V${c.y}H${end}`, head: head(end, c.y, dx, 0) };
}
function head(x: number, y: number, dx: number, dy: number) {
  const s = 7;
  if (dx) return `M${x} ${y - s / 1.4}L${x + dx * s} ${y}L${x} ${y + s / 1.4}Z`;
  return `M${x - s / 1.4} ${y}L${x} ${y + dy * s}L${x + s / 1.4} ${y}Z`;
}

export function AchievementTree({ g, now }: { g: Gamification; now: number }) {
  const colors = useColors();
  const dark = useScheme() === 'dark';
  const byCode = new Map<string, Achievement>(g.achievements.map((a) => [a.code, a]));
  const nodes = CATALOGUE.filter((n) => byCode.has(n.code));
  const earned = (code?: string) => !code || !!byCode.get(code)?.unlocked_at;
  const scroller = useRef<ScrollView>(null);
  const [box, setBox] = useState(0);
  const centred = useRef(false);

  // What is shown under the pit: the frame pressed, else the thing to do next
  // that is furthest along (a secret only when nothing else is next).
  const upNext = nodes.filter((n) => !earned(n.code) && earned(n.parent));
  const share = (n: Entry) => {
    const a = byCode.get(n.code)!;
    return a.secret ? -1 : a.progress / Math.max(1, a.target);
  };
  const nextUp = [...upNext].sort((x, y) => share(y) - share(x))[0];
  const [chosen, setChosen] = useState<string | null>(null);
  const open = byCode.get(chosen ?? nextUp?.code ?? nodes[0]?.code ?? '');

  const centre = (animated: boolean, width = box) => {
    const root = nodes[0];
    if (!root || !width) return;
    scroller.current?.scrollTo({ x: Math.max(0, Math.min(W - width, at(root).x - width / 2)), animated });
  };

  const tiers: FrameShape[] = ['advancement', 'goal', 'challenge'];
  const count = (tier: FrameShape) => {
    const list = g.achievements.filter((a) => a.tier === tier);
    return { done: list.filter((a) => a.unlocked_at).length, all: list.length };
  };

  return (
    <View style={{ gap: 10 }}>
      <View
        style={{ height: H, borderRadius: 12, overflow: 'hidden', backgroundColor: '#2a2a2f' }}
        onLayout={(e) => {
          const width = e.nativeEvent.layout.width;
          setBox(width);
          // Once, when the width is first known: start at the tree's root.
          if (!centred.current) {
            centred.current = true;
            requestAnimationFrame(() => centre(false, width));
          }
        }}>
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled bounces={false} overScrollMode="never">
          <View style={{ width: W, height: H }}>
            {Array.from({ length: Math.ceil(W / TILE) }, (_, i) => (
              <Image key={i} source={achievementPit} style={{ position: 'absolute', left: i * TILE, top: 0, width: TILE, height: H }} contentFit="fill" aria-hidden />
            ))}
            {/* The same rock in both themes, dimmer in the dark one. */}
            {dark && <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.5)' }} />}
            <Svg width={W} height={H} style={{ position: 'absolute' }} aria-hidden>
              {nodes.map((n) => {
                const parent = n.parent ? nodes.find((p) => p.code === n.parent) : undefined;
                if (!parent) return null;
                const { d, head: h } = arrow(at(parent), at(n));
                const stroke = earned(n.code) ? '#f1f1f4' : earned(n.parent) ? '#9b6cf0' : '#55555e';
                return (
                  <G key={n.code}>
                    <Path d={d} fill="none" stroke="#121214" strokeWidth={6} opacity={0.85} />
                    <Path d={d} fill="none" stroke={stroke} strokeWidth={2} />
                    <Path d={h} fill={stroke} stroke="#121214" strokeWidth={1.5} />
                  </G>
                );
              })}
            </Svg>
            {nodes.map((n) => {
              const a = byCode.get(n.code)!;
              const p = at(n);
              const on = !!a.unlocked_at;
              const hidden = a.secret && !on;
              const next = !on && earned(n.parent);
              const part = !on && !hidden && a.target > 1 && a.progress > 0 ? Math.min(1, a.progress / a.target) : 0;
              const isOpen = open?.code === n.code;
              return (
                <View key={n.code} style={{ position: 'absolute', left: p.x - NODE / 2, top: p.y - NODE / 2, width: NODE }}>
                  <Pressable
                    onPress={() => setChosen(n.code)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isOpen }}
                    accessibilityLabel={`${a.title}. ${a.description} ${on ? 'Earned.' : hidden ? '' : `${a.progress} of ${a.target}.`}`}
                    style={({ pressed }) => ({ width: NODE, height: NODE, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                    {/* What to do next has a ring of light; the one chosen, a yellow outline. */}
                    {(next || isOpen) && (
                      <View
                        pointerEvents="none"
                        style={{ position: 'absolute', top: -5, right: -5, bottom: -5, left: -5, borderRadius: 10, borderWidth: 2, borderColor: isOpen ? '#ffff55' : 'rgba(180, 140, 255, 0.9)', backgroundColor: isOpen ? 'transparent' : 'rgba(180, 140, 255, 0.22)' }}
                      />
                    )}
                    <Badge icon={iconOf(a.code, hidden)} shape={a.tier} done={on} size={NODE} dim={!on && !next} sunk={!on && !next} />
                  </Pressable>
                  {part > 0 && (
                    <View style={{ marginTop: 4, marginHorizontal: 6, height: 5, backgroundColor: '#121214', borderWidth: 1, borderColor: '#121214' }}>
                      <View style={{ flex: 1, width: `${Math.max(8, part * 100)}%`, backgroundColor: '#b48cff' }} />
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
        <Pressable
          onPress={() => centre(true)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back to the start of the tree"
          style={({ pressed }) => ({ position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: pressed ? 'rgba(18,18,20,0.92)' : 'rgba(18,18,20,0.72)' })}>
          <Icon as={LocateFixed} size={16} color="#f1f1f4" />
        </Pressable>
      </View>

      {open && <AchievementSlab a={open} now={now} />}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
        {tiers.map((t) => {
          const c = count(t);
          return (
            <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${HEAD[t]}s: ${c.done} of ${c.all}`}>
              <Image source={achievementFrames[t].done} style={{ width: 18, height: 18 }} contentFit="contain" aria-hidden />
              <Text variant="caption" style={{ color: colors.ink2 }}>
                {HEAD[t]}s{' '}
                <Text variant="caption" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {c.done}/{c.all}
                </Text>
              </Text>
            </View>
          );
        })}
      </View>
      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        Grey is earned, purple is to do, a ring of light is what’s next. Slide the rock to look around; press a frame to read it.
      </Text>
    </View>
  );
}
