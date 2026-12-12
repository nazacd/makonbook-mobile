import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { SUBJECT_LABEL, type ArenaProfile, type Subject } from '@/lib/api/arena';

import { ArCard, AText, Mono, Seg } from '../parts';
import { useArena } from '../theme';

// A player's two pictures (the web's History and Activity in
// screens/arena/Player): ratings after each ranked match as a line, and the
// last 26 weeks as a square a day. Both are drawn to the width they are
// given, so nothing scrolls sideways on a phone.

const H = 140;

/** The line through the ratings, in a box `w` wide. */
function linePath(points: { rating: number }[], w: number) {
  const rs = points.map((p) => p.rating);
  const lo = Math.min(...rs) - 10;
  const hi = Math.max(...rs) + 10;
  const x = (i: number) => (i / (points.length - 1)) * (w - 8) + 4;
  const y = (r: number) => H - 6 - ((r - lo) / (hi - lo || 1)) * (H - 12);
  return {
    d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join(' '),
    lo: Math.round(lo + 10),
    hi: Math.round(hi - 10),
    last: { x: x(points.length - 1), y: y(points[points.length - 1]!.rating) },
  };
}

/** Ratings after each ranked match, as a line. */
export function RatingHistory({ history }: { history: ArenaProfile['history'] }) {
  const { c } = useArena();
  const [subject, setSubject] = useState<Subject>('math');
  const [w, setW] = useState(0);
  const points = history[subject] ?? [];
  const path = points.length >= 2 && w > 0 ? linePath(points, w) : null;
  return (
    <ArCard style={{ marginTop: 24 }}>
      <View accessibilityRole="header">
        <AText weight="semiBold">Rating history</AText>
      </View>
      <Seg
        label="Subject"
        style={{ marginTop: 10 }}
        value={subject}
        onChange={setSubject}
        options={[
          { value: 'math', label: 'Math' },
          { value: 'english', label: 'English' },
        ]}
      />
      <View style={{ marginTop: 12, minHeight: H }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
        {points.length < 2 ? (
          <View style={{ height: H, justifyContent: 'center' }}>
            <AText soft size={13} center>
              Not enough ranked games yet.
            </AText>
          </View>
        ) : (
          path && (
            <>
              <View accessible accessibilityRole="image" accessibilityLabel={`${SUBJECT_LABEL[subject]} rating over ${points.length} ranked matches, from ${points[0]!.rating} to ${points[points.length - 1]!.rating}`}>
                <Svg width={w} height={H}>
                  <Path d={path.d} fill="none" stroke={c.brand} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  <Circle cx={path.last.x} cy={path.last.y} r={3.5} fill={c.brand} />
                </Svg>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <Mono size={11} color={c.soft}>
                  low {path.lo}
                </Mono>
                <Mono size={11} color={c.soft}>
                  high {path.hi}
                </Mono>
              </View>
            </>
          )
        )}
      </View>
    </ArCard>
  );
}

const DAY = 86400e3;

/** The 26 weeks from `since`, a column a week, with how many duels each day had. */
function weeksOf(activity: ArenaProfile['activity'], since: string) {
  const by = new Map(activity.map((a) => [a.day, a.matches]));
  const start = Date.parse(`${since}T00:00:00Z`);
  const weeks: { day: string; n: number }[][] = [];
  let total = 0;
  let max = 0;
  for (let w = 0; w < 26; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(start + (w * 7 + d) * DAY).toISOString().slice(0, 10);
      const n = by.get(day) ?? 0;
      total += n;
      max = Math.max(max, n);
      col.push({ day, n });
    }
    weeks.push(col);
  }
  return { weeks, total, max };
}

const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** `share` of one colour over another (both "#rrggbb"): the web's color-mix. */
function mix(over: string, under: string, share: number): string {
  const a = channels(over);
  const b = channels(under);
  return `rgb(${a.map((v, i) => Math.round(v * share + b[i]! * (1 - share))).join(',')})`;
}

/** The last 26 weeks, a square a day: the more duels, the stronger the purple. */
export function Activity({ activity, since }: { activity: ArenaProfile['activity']; since: string }) {
  const { c } = useArena();
  const [w, setW] = useState(0);
  const { weeks, total, max } = Number.isFinite(Date.parse(`${since}T00:00:00Z`)) ? weeksOf(activity, since) : { weeks: [], total: 0, max: 0 };
  const shade = (n: number) => (n === 0 ? c.surface2 : mix(c.brand, c.surface2, (25 + (75 * n) / Math.max(1, max)) / 100));
  // The web's squares are 13 with 3 between; a phone's are as large as 26 columns allow.
  const gap = w >= 26 * 13 + 25 * 3 ? 3 : 2;
  const size = w > 0 ? Math.max(3, Math.min(13, Math.floor((w - 25 * gap) / 26))) : 0;
  const said = `${total} ${total === 1 ? 'duel' : 'duels'} in the last 26 weeks`;
  return (
    <ArCard style={{ marginTop: 24 }}>
      <View accessibilityRole="header">
        <AText weight="semiBold">Activity</AText>
      </View>
      <View style={{ marginTop: 12, minHeight: 7 * 9 + 6 * 2 }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
        {size > 0 && (
          <View accessible accessibilityRole="image" accessibilityLabel={said} style={{ flexDirection: 'row', gap }}>
            {weeks.map((col, i) => (
              <View key={i} style={{ gap }}>
                {col.map((d) => (
                  <View key={d.day} style={{ width: size, height: size, borderRadius: 2, backgroundColor: shade(d.n) }} />
                ))}
              </View>
            ))}
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        <AText soft size={12}>
          {said}
        </AText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AText soft size={12}>
            less
          </AText>
          {[0, 1, 2, 3].map((n) => (
            <View key={n} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: shade(n === 0 ? 0 : (n * Math.max(1, max)) / 3) }} />
          ))}
          <AText soft size={12}>
            more
          </AText>
        </View>
      </View>
    </ArCard>
  );
}
