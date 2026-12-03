// What the student's Home shows, and in what order: chosen on "Dashboard
// layout" and kept per person on this phone (the web keeps its hidden widgets
// in the browser the same way). The top of Home (who you are, Mako's line)
// is not in the list: it always stays.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ClipboardCheck, Compass, Flame, GalleryHorizontal, LayoutGrid, LineChart, PlayCircle, Rocket, Signpost, SpellCheck, Target, XCircle, type LucideIcon } from 'lucide-react-native';

import type { Hue } from '@/design/colors';

export type WidgetKey = 'banner' | 'plan' | 'class' | 'shortcuts' | 'services' | 'sat' | 'week' | 'scores' | 'roadmap' | 'due' | 'continue' | 'vocab' | 'mistakes';

export type Widget = {
  label: string;
  line: string;
  icon: LucideIcon;
  hue: Hue;
  /** One of the cards under "Your numbers". */
  numbers?: boolean;
  /** Only for students in a group (their classes), or in a group of the school (work from teachers). */
  only?: 'group' | 'class';
};

export const WIDGETS: Record<WidgetKey, Widget> = {
  banner: { label: 'Banner', line: 'What is on now, and where to go next', icon: GalleryHorizontal, hue: 'pink' },
  plan: { label: 'Today’s plan', line: 'The one thing worth doing today', icon: Compass, hue: 'primary' },
  class: { label: 'Next class', line: 'When and where, and your attendance', icon: CalendarClock, hue: 'orange', only: 'group' },
  shortcuts: { label: 'Shortcuts', line: 'Four ways in, two by two', icon: Rocket, hue: 'blue' },
  services: { label: 'More to do', line: 'The other sections as tiles', icon: LayoutGrid, hue: 'teal' },
  sat: { label: 'Your SAT', line: 'The goal, the test day, the last mock', icon: Target, hue: 'primary', numbers: true },
  week: { label: 'This week', line: 'Streak, level and the days studied', icon: Flame, hue: 'amber', numbers: true },
  scores: { label: 'Mock scores', line: 'Every full test so far', icon: LineChart, hue: 'slate', numbers: true },
  roadmap: { label: 'Roadmap', line: 'How far along the road', icon: Signpost, hue: 'teal', numbers: true },
  due: { label: 'Due work', line: 'What your teachers set', icon: ClipboardCheck, hue: 'green', numbers: true, only: 'class' },
  continue: { label: 'Continue', line: 'A test left half-done', icon: PlayCircle, hue: 'pink', numbers: true },
  vocab: { label: 'Vocabulary', line: 'Words to study today', icon: SpellCheck, hue: 'violet', numbers: true },
  mistakes: { label: 'Incorrect questions', line: 'What the mock tests marked wrong', icon: XCircle, hue: 'blue', numbers: true },
};

export const DEFAULT_ORDER: WidgetKey[] = ['banner', 'plan', 'class', 'shortcuts', 'services', 'sat', 'week', 'scores', 'roadmap', 'due', 'continue', 'vocab', 'mistakes'];
const DEFAULT_HIDDEN: WidgetKey[] = ['vocab', 'mistakes'];

export type Layout = { order: WidgetKey[]; hidden: WidgetKey[] };

export const DEFAULT_LAYOUT: Layout = { order: DEFAULT_ORDER, hidden: DEFAULT_HIDDEN };

const known = (k: unknown): k is WidgetKey => typeof k === 'string' && k in WIDGETS;

/** What was kept, made whole: unknown names dropped, a widget added since comes in at its usual place. */
export function normalise(raw: unknown): Layout {
  const kept = raw as Partial<Layout> | null;
  if (!kept || !Array.isArray(kept.order)) return DEFAULT_LAYOUT;
  const order = [...new Set(kept.order.filter(known))];
  const hidden = new Set((Array.isArray(kept.hidden) ? kept.hidden : []).filter(known));
  for (const key of DEFAULT_ORDER) {
    if (order.includes(key)) continue;
    // After the widget it follows by default, if that one is here.
    const before = DEFAULT_ORDER[DEFAULT_ORDER.indexOf(key) - 1];
    const at = before ? order.indexOf(before) : -1;
    order.splice(at + 1, 0, key);
    if (DEFAULT_HIDDEN.includes(key)) hidden.add(key);
  }
  return { order, hidden: order.filter((k) => hidden.has(k)) };
}

export const isDefault = (l: Layout) => l.order.join() === DEFAULT_ORDER.join() && [...l.hidden].sort().join() === [...DEFAULT_HIDDEN].sort().join();

const storage = (person: number) => `@makonbook/home/${person}/layout`;

/** The person's layout, and the way to change it (shown at once, kept on the phone). */
export function useHomeLayout(person: number) {
  const queryClient = useQueryClient();
  const key = ['home-layout', person] as const;
  const query = useQuery({
    queryKey: key,
    staleTime: Infinity,
    queryFn: async () => {
      try {
        const raw = await AsyncStorage.getItem(storage(person));
        return normalise(raw ? JSON.parse(raw) : null);
      } catch {
        return DEFAULT_LAYOUT;
      }
    },
  });
  const save = (next: Layout) => {
    queryClient.setQueryData(key, next);
    (isDefault(next) ? AsyncStorage.removeItem(storage(person)) : AsyncStorage.setItem(storage(person), JSON.stringify(next))).catch(() => {});
  };
  return { layout: query.data ?? DEFAULT_LAYOUT, ready: query.data !== undefined, save };
}
