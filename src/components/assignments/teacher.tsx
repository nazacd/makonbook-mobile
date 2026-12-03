import { router } from 'expo-router';
import { Check, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { Icon } from '@/components/Icon';
import { RichContent } from '@/components/practice/RichContent';
import { ProgressBar } from '@/components/Progress';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { KIND, type Assignment, type AssignmentQuestion, type ImageLinks } from '@/lib/api/assignments';
import { dueShort } from '@/lib/assignments/format';
import { parseClassName, teacherTitle } from '@/lib/groups';
import { testName } from '@/lib/practice/run';
import type { PackageImage } from '@/lib/practice/types';
import { formatDate } from '@/lib/schedule';

import { KIND_HUE, KIND_ICON } from './AssignmentCard';

// The teacher's side of assignments (the web's components/assignments): a
// row for their lists, a question as the teacher sees it (the key shown), and
// a way to pick a day and a time without the system's picker.

export const STATUS: Record<Assignment['status'], { text: string; tone: ChipTone }> = {
  scheduled: { text: 'Scheduled', tone: 'neutral' },
  open: { text: 'Open', tone: 'info' },
  overdue: { text: 'Past deadline', tone: 'bad' },
  closed: { text: 'Closed', tone: 'neutral' },
};

/** "avg 74%", "avg 1180", or nothing yet. */
export function average(a: Assignment): string | null {
  const s = a.summary;
  if (a.kind === 'exam') return s.average_score != null ? `avg ${Math.round(s.average_score)}` : null;
  return s.average_percent != null ? `avg ${Math.round(s.average_percent)}%` : null;
}

/** One assignment in the teacher's lists: what, which group, when due, and how many of the group are done. */
export function TeacherAssignmentRow({ a, now, showGroup = true }: { a: Assignment; now: number; showGroup?: boolean }) {
  const colors = useColors();
  const s = a.summary;
  const status = STATUS[a.status];
  const group = teacherTitle(parseClassName(a.group_name));
  const avg = average(a);
  const hue = colors[KIND_HUE[a.kind]];
  const meta = [KIND[a.kind].label, showGroup && group, `${a.questions} q`, a.status === 'scheduled' ? `opens ${dueShort(a.opens_at, now)}` : `due ${dueShort(a.due_at, now)}`].filter(Boolean).join(' · ');
  return (
    <Tappable
      onPress={() => router.push({ pathname: '/assign/[id]', params: { id: a.id } })}
      radius={16}
      surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12 }}
      accessibilityRole="button"
      accessibilityLabel={`${testName(a.title)}. ${status.text}. ${meta}. ${s.done} of ${s.students} done${s.late ? `, ${s.late} late` : ''}`}>
      <View style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 }}>
        <Icon as={KIND_ICON[a.kind]} size={20} color={hue} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="headline" numberOfLines={1} style={{ color: colors.ink, flexShrink: 1 }}>
            {testName(a.title)}
          </Text>
          <View>
            <Chip label={status.text} tone={status.tone} />
          </View>
        </View>
        <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
          {meta}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <ProgressBar value={s.students ? s.done / s.students : 0} height={5} />
          </View>
          <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {s.done}/{s.students} done{avg ? ` · ${avg}` : s.in_progress ? ` · ${s.in_progress} working` : ''}
          </Text>
          {s.late > 0 && (
            <Text variant="caption" style={{ color: colors.bad, fontVariant: ['tabular-nums'] }}>
              {s.late} late
            </Text>
          )}
        </View>
      </View>
      <Icon as={ChevronRight} size={18} color={colors.ink3} />
    </Tappable>
  );
}

/** The server's signed picture links, in the shape RichContent takes. */
export function useRichImages(links: ImageLinks | undefined) {
  return useMemo(() => {
    const images: Record<string, PackageImage> = {};
    const out: Record<string, string> = {};
    for (const [key, img] of Object.entries(links ?? {})) {
      images[key] = { file: key, bytes: 0, width: img.width, height: img.height };
      out[key] = img.url;
    }
    return { images, links: out };
  }, [links]);
}
export type RichImages = ReturnType<typeof useRichImages>;

const LETTERS = ['A', 'B', 'C', 'D'];
const DIFFICULTY = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

export function QuestionTags({ q }: { q: Pick<AssignmentQuestion, 'skill' | 'difficulty' | 'type'> }) {
  const colors = useColors();
  const tone = { easy: colors.good, medium: colors.watch, hard: colors.bad } as const;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, flexShrink: 1 }}>
      <Text variant="caption" numberOfLines={1} style={{ color: colors.ink2, flexShrink: 1 }}>
        {q.skill}
      </Text>
      {q.difficulty && (
        <Text variant="caption" style={{ color: tone[q.difficulty] }}>
          {DIFFICULTY[q.difficulty]}
        </Text>
      )}
      {q.type === 'grid_in' && (
        <Text variant="caption" style={{ color: colors.ink3 }}>
          Grid-in
        </Text>
      )}
    </View>
  );
}

/** A question as the teacher sees it: the key marked, `given` (a student's answer) painted, `side` a note on each choice (how many picked it). */
export function QuestionView({ q, img, given, side, showKey = true }: { q: AssignmentQuestion; img: RichImages; given?: string | null; side?: (letter: string) => ReactNode; showKey?: boolean }) {
  const colors = useColors();
  const [explain, setExplain] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      {!!q.passage && (
        <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10 }}>
          <RichContent text={q.passage} images={img.images} links={img.links} fontSize={14} color={colors.ink2} />
        </View>
      )}
      <RichContent text={q.stem} images={img.images} links={img.links} fontSize={15} />
      {q.choices ? (
        <View style={{ gap: 6 }}>
          {LETTERS.filter((l) => q.choices![l] != null).map((l) => {
            const key = showKey && q.correct === l;
            const picked = given === l;
            return (
              <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: key ? colors.good : picked ? colors.bad : colors.line, backgroundColor: key ? colors.goodTint : picked ? colors.badTint : colors.surface, paddingHorizontal: 10, paddingVertical: 8 }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: key || picked ? 0 : 1, borderColor: colors.lineStrong, backgroundColor: key ? colors.good : picked ? colors.bad : 'transparent' }}>
                  <Text variant="caption" style={{ color: key || picked ? '#ffffff' : colors.ink2 }}>
                    {l}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <RichContent text={q.choices![l]!} images={img.images} links={img.links} displayMath fontSize={14} />
                </View>
                {side?.(l)}
                {key && <Icon as={Check} size={16} color={colors.good} strokeWidth={2.6} />}
              </View>
            );
          })}
        </View>
      ) : (
        showKey && (
          <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.good, backgroundColor: colors.goodTint, paddingHorizontal: 12, paddingVertical: 8 }}>
            <Text variant="subhead" style={{ color: colors.ink }}>
              <Text variant="subhead" weight="bold" style={{ color: colors.good }}>
                Accepted:{' '}
              </Text>
              {(q.accepted ?? []).join(', ') || '—'}
              {given != null ? `   Answer given: ${given || 'blank'}` : ''}
            </Text>
          </View>
        )
      )}
      {showKey && !!q.explanation && (
        <View>
          <Pressable onPress={() => setExplain(!explain)} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: explain }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 32 }}>
            <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
              {explain ? 'Hide explanation' : 'Show explanation'}
            </Text>
            <Icon as={explain ? ChevronUp : ChevronDown} size={14} color={colors.accent} />
          </Pressable>
          {explain && (
            <View style={{ borderLeftWidth: 3, borderLeftColor: colors.info, backgroundColor: colors.surface2, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, marginTop: 4 }}>
              <RichContent text={q.explanation} images={img.images} links={img.links} fontSize={14} color={colors.ink2} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// --- A day and a time, Tashkent's ---

const TASHKENT_MS = 5 * 3_600_000;
const TIMES = ['08:00', '12:00', '15:00', '18:00', '21:00', '23:59'];

/** A day and a time of day in Tashkent, as the moment they name. */
export const tashkent = (day: string, time: string) => new Date(`${day}T${time}:00+05:00`).toISOString();
/** A moment's day and time of day in Tashkent. */
export function partsOf(iso: string): { day: string; time: string } {
  const s = new Date(Date.parse(iso) + TASHKENT_MS).toISOString();
  return { day: s.slice(0, 10), time: s.slice(11, 16) };
}

/**
 * Picks a day (today and the two weeks after it) and a time of day, as chips:
 * no system picker, the same on both phones. A value outside the chips (set on
 * the web) is shown as a chip of its own.
 */
export function WhenPicker({ value, onChange, today }: { /** An ISO moment. */ value: string; onChange: (iso: string) => void; /** Today in Tashkent, YYYY-MM-DD. */ today: string }) {
  const { day, time } = partsOf(value);
  const start = Date.parse(`${today}T00:00:00Z`);
  const days = Array.from({ length: 15 }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
  const label = (d: string, i: number) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : formatDate(d));
  return (
    <View style={{ gap: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {!days.includes(day) && <Chip label={`${formatDate(day)} ${day.slice(0, 4)}`} selected onPress={() => {}} />}
        {days.map((d, i) => (
          <Chip key={d} label={label(d, i)} selected={d === day} onPress={() => onChange(tashkent(d, time))} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {!TIMES.includes(time) && <Chip label={time} selected onPress={() => {}} />}
        {TIMES.map((t) => (
          <Chip key={t} label={t} selected={t === time} onPress={() => onChange(tashkent(day, t))} />
        ))}
      </View>
    </View>
  );
}
