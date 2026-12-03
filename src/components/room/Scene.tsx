import Svg, { Circle, G, Image as SvgImage, Path, Rect } from 'react-native-svg';

import { achievementItems, type AchievementItem } from '@/design/assets';
import type { MakoSeason } from '@/components/mascot/Mako';

import { GLOW, ROOM_ITEMS, RoomDefs, THUMB, THUMB_OF, WALLPAPER, WINDOW_VIEW, type RoomSlot } from './items';

// Mako's room, drawn (the API's spec 28; the web's components/room/Scene):
// a wall with its paper, a window onto the season, the wall art, three
// shelves for the achievements earned, the floor with a rug, a light, a plant
// and the furniture. In the dark theme it is night: a veil over the room, the
// sky dark in the window, and the lamps that are placed glow. The stage is
// 960 × 600; the drawings are in items.tsx (generated from the web's), and
// their patterns and gradients (RoomDefs) go first in every Svg.

export type ShelfTrophy = { code: string; title: string; icon: AchievementItem };

/** How many trophies the three shelves hold. */
export const SHELF_ROOM = 30;
const SHELVES = [78, 168, 258];
const PER_SHELF = 10;
/** Back to front after the wall art and the shelves. */
const FLOOR_ORDER: RoomSlot[] = ['rug', 'corner', 'plant', 'desk'];
export const STAGE = { w: 960, h: 600 };
const FLOOR = 430;

// The floorboards: rows 46 tall from the wall down, each row's joints 260
// apart and shifted from the row above.
const SEAMS = [120, 60, 180, 100];
function boards(x0: number, x1: number, bottom: number): string {
  let d = '';
  for (let k = 0, y = FLOOR; y < bottom; k++, y += 46) {
    const next = Math.min(bottom, y + 46);
    if (k > 0) d += `M${x0} ${y}H${x1}`;
    const first = SEAMS[k % SEAMS.length]! + 260 * Math.ceil((x0 - SEAMS[k % SEAMS.length]!) / 260);
    for (let x = first; x < x1; x += 260) d += `M${x} ${y}V${next}`;
  }
  return d;
}
const BOARDS = boards(0, STAGE.w, STAGE.h);

export function RoomScene({ equipped, season, trophies, night }: { equipped: Record<RoomSlot, string>; season: MakoSeason; trophies: ShelfTrophy[]; /** The dark theme: the room at night. */ night: boolean }) {
  const paper = WALLPAPER[equipped.wallpaper];
  const glows = [equipped.corner, equipped.desk].flatMap((code) => (GLOW[code] ? [{ code, ...GLOW[code] }] : []));
  return (
    <Svg width="100%" style={{ aspectRatio: STAGE.w / STAGE.h }} viewBox={`0 0 ${STAGE.w} ${STAGE.h}`} preserveAspectRatio="xMidYMid slice">
      <RoomDefs />
      {/* the wall, papered */}
      <G key={equipped.wallpaper}>{paper ? <Rect x={0} y={0} width={STAGE.w} height={FLOOR} fill={`url(#${paper})`} /> : ROOM_ITEMS[equipped.wallpaper]}</G>
      <Rect x={0} y={0} width={STAGE.w} height={FLOOR} fill="url(#roomWallShade)" />

      {/* the window: today's season outside, the night sky in the dark theme */}
      <G>
        <Rect x={60} y={70} width={230} height={230} rx={8} fill="#ffffff" stroke="#d6cbe9" strokeWidth={3} />
        <G clipPath="url(#roomWindowClip)">
          {WINDOW_VIEW[season]}
          {night && (
            <G>
              <Rect x={72} y={82} width={206} height={206} fill="#141842" opacity={0.72} />
              <Path d="M246 104A20 20 0 1 0 256 136A16 16 0 1 1 246 104Z" fill="#fff3bf" />
              <G fill="#fff8dc">
                <Circle cx={98} cy={104} r={1.8} />
                <Circle cx={150} cy={96} r={1.4} />
                <Circle cx={196} cy={126} r={1.6} />
                <Circle cx={120} cy={150} r={1.2} />
              </G>
            </G>
          )}
        </G>
        <Path d="M175 82V288M72 185H278" stroke="#ffffff" strokeWidth={7} />
        <Path d="M175 82V288M72 185H278" stroke="#d6cbe9" strokeWidth={2} />
        <Rect x={48} y={296} width={254} height={14} rx={4} fill="#ffffff" stroke="#d6cbe9" strokeWidth={2} />
        <Path d="M58 62C70 140 66 220 46 300H70C80 220 82 140 80 62Z" fill="#c9b6ee" opacity={0.7} />
        <Path d="M292 62C280 140 284 220 304 300H280C270 220 268 140 270 62Z" fill="#c9b6ee" opacity={0.7} />
        <Rect x={46} y={56} width={262} height={8} rx={4} fill="#8a5a3c" />
      </G>

      <G key={equipped.art}>{ROOM_ITEMS[equipped.art]}</G>

      {/* the shelves: an achievement earned is its item, standing here */}
      <G>
        {SHELVES.map((y) => (
          <G key={y}>
            <Rect x={642} y={y} width={276} height={10} rx={3} fill="#8a5a3c" />
            <Path d={`M656 ${y + 10}H666V${y + 26}Z M894 ${y + 10}H904V${y + 26}Z`} fill="#6b4630" />
          </G>
        ))}
        {trophies.slice(0, SHELF_ROOM).map((t, k) => (
          <SvgImage key={t.code} href={achievementItems[t.icon]} x={648 + (k % PER_SHELF) * 27} y={SHELVES[Math.floor(k / PER_SHELF)]! - 24} width={24} height={24} />
        ))}
      </G>

      {/* the floor, boarded */}
      <Rect x={0} y={FLOOR} width={STAGE.w} height={STAGE.h - FLOOR} fill="url(#roomFloor)" />
      <Path d={BOARDS} stroke="#b88a5c" strokeWidth={2} opacity={0.55} fill="none" />
      <Rect x={0} y={FLOOR - 8} width={STAGE.w} height={12} fill="#f4eee6" />

      {FLOOR_ORDER.map((slot) => (
        <G key={equipped[slot]}>{ROOM_ITEMS[equipped[slot]]}</G>
      ))}

      {/* night: the room dims, the lamps placed glow */}
      {night && (
        <>
          <Rect x={0} y={0} width={STAGE.w} height={STAGE.h} fill="#0d0f2e" opacity={0.42} />
          {glows.map((g) => (
            <Circle key={g.code} cx={g.cx} cy={g.cy} r={g.r} fill="url(#roomGlow)" />
          ))}
        </>
      )}
    </Svg>
  );
}

/** An item on its own: the same drawing through its slot's window. */
export function RoomThumb({ slot, code, width, height }: { slot: RoomSlot; code: string; width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={THUMB_OF[code] ?? THUMB[slot]} preserveAspectRatio="xMidYMid slice">
      <RoomDefs />
      {ROOM_ITEMS[code]}
    </Svg>
  );
}
