// Small things the leaderboard and the decks share between screens.

import type { Hue } from '@/design/colors';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "November" from "2026-11". */
export function monthName(month: string): string {
  return MONTHS[(Number(month.split('-')[1]) || 1) - 1] ?? '';
}

/** The medals: gold, silver, bronze, the same in both themes (as on the competitions' board). */
export const MEDAL = [
  { bg: '#e8b923', fg: '#3d2c00' },
  { bg: '#c4ccd6', fg: '#253041' },
  { bg: '#d08a52', fg: '#3b1d06' },
];

const HUES: Hue[] = ['violet', 'teal', 'pink', 'orange', 'green', 'blue'];

/** A deck's colour, the same every time: from its id. */
export function deckHue(id: string): Hue {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length]!;
}
