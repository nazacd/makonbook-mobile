import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as haptics from '@/design/haptics';
import { springs } from '@/design/motion';
import type { AchievementItem } from '@/design/assets';
import { needsPhone } from '@/lib/api/accounts';
import { useGamification, type Gamification } from '@/lib/api/gamification';
import { useMe } from '@/lib/api/queries';
import { ICON, iconOf } from '@/lib/gamification/catalogue';
import { usePerson } from '@/lib/practice/hooks';
import { chime } from '@/lib/sounds';

import { headColor, Slab, SlabText, useSlabColors, type SlabKind } from './Slab';

// Achievement toasts, the old games' way (the web's Toasts): a slab with the
// item's icon drops in at the top, holds a few seconds, leaves; the next one
// waits its turn. One fires for every achievement unlocked and every quest
// done since this phone last looked, so work finished on the web shows up
// here too. The first look on a phone marks everything as seen without a
// toast; more than four at once are summed up. Pressing a toast opens Progress.
// Each unlock comes with the phone's own tap of success and, unless sounds are
// off in Me, the web's chime (lib/sounds); the evening nudge has the quest's
// chime and no tap, and the cobweb is silent.

type Toast = { id: string; kind: SlabKind | 'nudge'; title: string; icon: AchievementItem };
type Seen = { achievements: Record<string, string>; quests: Record<string, string> };

const HOLD = 5000;
const LEAVE = 300;
/** More than this many new at once are not shown one by one. */
const MOST_AT_ONCE = 4;

/** Under this key lib/auth/erase.ts forgets it with the person. */
const seenKey = (person: string) => `@makonbook/toasts/${person}/seen`;

async function readSeen(person: string): Promise<Seen | null> {
  try {
    const raw = await AsyncStorage.getItem(seenKey(person));
    return raw ? (JSON.parse(raw) as Seen) : null;
  } catch {
    return null;
  }
}

/** What g holds that `seen` doesn't; and the record to keep afterwards. */
export function fresh(g: Gamification, seen: Seen | null, hour: number): { toasts: Toast[]; seen: Seen } {
  const next: Seen = { achievements: {}, quests: {} };
  const toasts: Toast[] = [];
  for (const a of g.achievements) {
    if (!a.unlocked_at) continue;
    next.achievements[a.code] = a.unlocked_at;
    if (seen && seen.achievements[a.code] !== a.unlocked_at) {
      toasts.push({ id: `a:${a.code}:${a.unlocked_at}`, kind: a.tier === 'challenge' ? 'challenge' : 'achievement', title: a.title, icon: iconOf(a.code) });
    }
  }
  for (const q of [...g.quests.daily, ...g.quests.weekly]) {
    if (!q.done_at) continue;
    next.quests[`${q.code}@${q.done_at}`] = q.done_at;
    if (seen && !seen.quests[`${q.code}@${q.done_at}`]) toasts.push({ id: `q:${q.code}:${q.done_at}`, kind: 'quest', title: q.title, icon: ICON.quest });
  }
  // Back after a week of nothing: a cobweb, once per such gap. Not an achievement.
  const days = g.streak.days;
  const dead = days.slice(-7).every((d) => !d.active);
  const lastActive = [...days].reverse().find((d) => d.active)?.day;
  if (dead && lastActive) {
    const key = `cobwebs@${lastActive}`;
    next.quests[key] = lastActive;
    if (seen && !seen.quests[key]) toasts.push({ id: `n:${key}`, kind: 'none', title: 'A week of cobwebs', icon: ICON.cobwebs });
  }
  // Evening, and nothing done today: one nudge a day, in the old games' oldest words.
  if (hour >= 18 && !g.streak.active_today && g.xp_total > 0) {
    const key = `nudge@${g.streak.days.at(-1)?.day ?? ''}`;
    next.quests[key] = key;
    if (seen && !seen.quests[key]) toasts.push({ id: `g:${key}`, kind: 'nudge', title: 'please lock in', icon: ICON.nudge });
  }
  return { toasts, seen: next };
}

const HEAD: Record<Toast['kind'], string> = {
  achievement: 'Achievement unlocked!',
  goal: 'Achievement unlocked!',
  challenge: 'Challenge complete!',
  quest: 'Quest done!',
  none: 'Not an achievement',
  nudge: 'Achievement get!',
};

/** Mounted once over the signed-in screens. */
export function AchievementToasts() {
  const me = useMe().data;
  const person = usePerson();
  const student = me?.kind === 'student' && !needsPhone(me);
  const g = useGamification(student).data;
  // A test or a study session is not interrupted: its toasts wait until it is left.
  const pathname = usePathname();
  const busy = pathname.startsWith('/practice/run') || pathname.startsWith('/vocab/study') || pathname.startsWith('/vocab/play') || pathname.startsWith('/placement') || pathname.startsWith('/assessment') || pathname.startsWith('/training/drill');
  const [queue, setQueue] = useState<Toast[]>([]);

  // New unlocks since the last look go on the queue.
  useEffect(() => {
    if (!g || !student) return;
    let left = false;
    readSeen(person).then((had) => {
      if (left) return;
      const { toasts: all, seen } = fresh(g, had, new Date().getHours());
      AsyncStorage.setItem(seenKey(person), JSON.stringify(seen)).catch(() => {});
      // A long run at once (weeks of work done on the web): the first few, then one for the rest.
      const toasts = all.length > MOST_AT_ONCE ? [...all.slice(0, MOST_AT_ONCE - 1), { id: `more:${all[MOST_AT_ONCE - 1]!.id}`, kind: 'achievement' as const, title: `and ${all.length - MOST_AT_ONCE + 1} more`, icon: ICON.fallback }] : all;
      if (toasts.length) setQueue((q) => [...q, ...toasts.filter((x) => !q.some((y) => y.id === x.id))]);
    });
    return () => {
      left = true;
    };
  }, [g, person, student]);

  const current = busy ? undefined : queue[0];
  if (!current) return null;
  return <ToastSlab key={current.id} toast={current} onGone={() => setQueue((q) => q.filter((t) => t.id !== current.id))} onOpen={() => setQueue([])} />;
}

// One at a time: in, hold, out, next.
function ToastSlab({ toast, onGone, onOpen }: { toast: Toast; onGone: () => void; onOpen: () => void }) {
  const insets = useSafeAreaInsets();
  const mc = useSlabColors();
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(0);
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });

  useEffect(() => {
    shown.value = reduceMotion ? withTiming(1, { duration: 200 }) : withSpring(1, springs.default);
    if (toast.kind === 'achievement' || toast.kind === 'challenge' || toast.kind === 'quest') {
      haptics.success();
      chime(toast.kind);
    } else if (toast.kind === 'nudge') chime('quest');
    const out = setTimeout(() => {
      shown.value = withTiming(0, { duration: LEAVE });
    }, HOLD);
    const next = setTimeout(() => gone.current(), HOLD + LEAVE);
    return () => {
      clearTimeout(out);
      clearTimeout(next);
    };
  }, [shown, reduceMotion, toast.kind]);

  const style = useAnimatedStyle(() => (reduceMotion ? { opacity: shown.value } : { opacity: Math.min(1, shown.value * 2), transform: [{ translateY: (shown.value - 1) * 90 }] }));
  const kind: SlabKind = toast.kind === 'nudge' ? 'achievement' : toast.kind;
  const head = HEAD[toast.kind];
  return (
    <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', top: insets.top + 8, left: 8, right: 8, alignItems: 'center' }, style]}>
      <Pressable
        onPress={() => {
          onOpen();
          if (toast.kind === 'nudge') router.navigate('/');
          else router.push('/progress');
        }}
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${head} ${toast.title}`}
        accessibilityHint={toast.kind === 'nudge' ? 'Opens Home' : 'Opens your progress'}
        style={{ width: '100%', maxWidth: 420, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 8 }}>
        <Slab icon={toast.icon}>
          <SlabText size={15} color={headColor(mc, kind)}>
            {head}
          </SlabText>
          <SlabText color={mc.title}>{toast.title}</SlabText>
        </Slab>
      </Pressable>
    </Animated.View>
  );
}
