import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { FORMAT_LABEL, SUBJECT_LABEL, type ArenaCup, type ArenaCupSummary } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { serverNow } from '@/lib/arena/stream';

import { mmss } from '../parts';

// The cups' words and small rules (the web's screens/arena/Cups.tsx).

/** How long until an instant, said briefly: 4:05, 2 h 10 min, 3 d 4 h. */
export function untilText(ms: number): string {
  const s = Math.ceil(ms / 1000);
  if (s < 3600) return mmss(s);
  const h = Math.floor(s / 3600);
  if (h < 24) return `${h} h ${Math.floor((s % 3600) / 60)} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

const two = (n: number) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A moment in Tashkent's time (five hours ahead of UTC the year round), whatever the phone's own zone: "Sat 6 Dec, 15:40". */
export function whenText(iso: string): string {
  const t = new Date(Date.parse(iso) + 5 * 3_600_000);
  return `${DAYS[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}, ${two(t.getUTCHours())}:${two(t.getUTCMinutes())}`;
}

/** A day on this phone's clock, for choosing a start: "Today", "Tomorrow", "Wed 9 Dec". */
export function dayText(t: Date, offset: number): string {
  return offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : `${DAYS[t.getDay()]} ${t.getDate()} ${MONTHS[t.getMonth()]}`;
}

export const metaOf = (c: Pick<ArenaCupSummary, 'subject' | 'format' | 'best_of'>) => `${SUBJECT_LABEL[c.subject]} ${FORMAT_LABEL[c.format]}${c.best_of === 3 ? ', best of 3' : ''}`;

/** Being played: its groups or its knockout. */
export const running = (s: ArenaCupSummary['status']) => s === 'groups' || s === 'knockout';

export function roundName(c: Pick<ArenaCup, 'ties'>, round: number): string {
  const n = c.ties.filter((t) => t.round === round && t.stage === 'knockout').length;
  return n === 1 ? 'Final' : n === 2 ? 'Semi-finals' : n === 4 ? 'Quarter-finals' : n > 0 ? `Round of ${n * 2}` : `Round ${round}`;
}

/**
 * What the server said about a cup, in words. The web words the wrong
 * password itself and leaves the rest to the general wording, which has
 * nothing for a cup that is full or has started: those are worded here.
 */
export function cupError(error: unknown): string {
  if (error instanceof ApiError)
    switch (error.code) {
      case 'wrong_password':
        return 'That password isn’t right.';
      case 'no_cup':
        return 'There is no such cup.';
      case 'cup_full':
        return 'This cup is full.';
      case 'cup_started':
        return 'This cup has started already.';
      case 'too_few_players':
        return 'Two players are needed.';
      case 'too_many_cups':
        return 'You already have three cups waiting to start.';
      case 'in_match':
        return 'You’re in a match right now. Finish it first.';
    }
  return describeError(error);
}

/** Time left until an instant on the server's clock, in ms; looked at again every `every` ms (a list's rows need less often than a page's one clock). */
export function useLeft(endsAt: string | null | undefined, every = 250): number {
  const target = endsAt ? Date.parse(endsAt) : NaN;
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    const t = setInterval(() => setNow(serverNow()), every);
    return () => clearInterval(t);
  }, [target, every]);
  return Number.isFinite(target) ? Math.max(0, target - now) : 0;
}

/** To a cup's page. */
export function openCup(id: string): void {
  router.push({ pathname: '/arena/cups/[id]', params: { id } });
}

/** Back to the Cups tab with nothing above it. */
export function toCups(): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/arena/cups');
}
