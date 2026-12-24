import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Minus, NotebookPen, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { Icon } from '@/components/Icon';
import { EmptyState } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { plainText, type GroupFoundation, type HomeworkProgress } from '@/lib/api/foundation';
import type { HomeworkGroupCheck } from '@/lib/api/homework';
import { normalCase } from '@/lib/groups';
import { formatDate, schoolClock } from '@/lib/schedule';

import { nameOf, plural, progressLine } from './words';

// A group's homework as its teachers read it (the API's spec 43): the support
// teacher's checks, each with every student's mark, and each student's core
// homework in the app, a lesson at a time. Nothing here can be changed: only
// the support teacher marks.

/** The API sends the homework's progress with the group (an older one doesn't). */
export const hasHomework = (g: GroupFoundation | undefined): boolean => !!g?.students.some((s) => s.lessons.some((l) => (l.homework as HomeworkProgress | undefined) != null));

export function GroupChecks({ checks }: { checks: HomeworkGroupCheck[] }) {
  const [open, setOpen] = useState<string | null>(checks[0]?.id ?? null);
  if (checks.length === 0) return <EmptyState icon={NotebookPen} title="No checks yet" message="When a support teacher checks this group’s homework at the start of a lesson, it shows here." />;
  return (
    <View style={{ gap: 10 }}>
      {checks.map((c) => (
        <CheckCard key={c.id} c={c} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />
      ))}
    </View>
  );
}

function statusOf(c: HomeworkGroupCheck): { tone: ChipTone; text: string } {
  if (c.status === 'finished') return c.not_done > 0 ? { tone: 'watch', text: `${c.not_done} not done` } : { tone: 'good', text: 'All done' };
  if (c.status === 'closed') return { tone: 'neutral', text: 'Not finished' };
  return { tone: 'primary', text: c.marked > 0 ? `${c.marked} of ${c.students.filter((x) => x.mark || x.attendance !== 'absent').length} marked` : 'Not started' };
}

function CheckCard({ c, open, onToggle }: { c: HomeworkGroupCheck; open: boolean; onToggle: () => void }) {
  const colors = useColors();
  const s = statusOf(c);
  const rank = (d: boolean | undefined) => (d === false ? 0 : d === undefined ? 1 : 2);
  const students = [...c.students].sort((a, b) => rank(a.mark?.done) - rank(b.mark?.done));
  const by = c.support_teacher ? normalCase(c.support_teacher.name) : null;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${formatDate(c.day)}, ${s.text}${by ? `, checked by ${by}` : ''}`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
        <View style={{ flex: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            {formatDate(c.day)}
          </Text>
          <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
            {[schoolClock(Date.parse(c.starts_at)), by].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Chip label={s.text} tone={s.tone} />
        <Icon as={open ? ChevronUp : ChevronDown} size={18} color={colors.ink3} />
      </Pressable>
      {open && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 14, paddingVertical: 4 }}>
          {students.map((x, i) => {
            const m = x.mark;
            const none = x.attendance === 'absent' ? 'Absent' : 'Not marked';
            return (
              <View key={x.client_id} accessible accessibilityLabel={`${nameOf(x)}: ${m ? (m.done ? 'done' : 'not done') : none}${m && x.attendance === 'absent' ? ', absent' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                <Icon as={m ? (m.done ? Check : X) : Minus} size={17} color={m ? (m.done ? colors.good : colors.bad) : colors.ink3} strokeWidth={3} />
                <Text variant="subhead" weight="semiBold" style={{ flex: 1, color: colors.ink }}>
                  {nameOf(x)}
                </Text>
                <Text variant="footnote" style={{ color: m && !m.done ? colors.bad : colors.ink2 }}>
                  {m ? `${m.done ? 'Done' : 'Not done'}${x.attendance === 'absent' ? ', absent' : ''}` : none}
                </Text>
              </View>
            );
          })}
          {c.status === 'closed' && (
            <Text variant="footnote" style={{ color: colors.ink3, paddingVertical: 8 }}>
              The day ended before the check was finished, so no parents were told about homework.
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

/** Each student's core homework of one lesson, as the app counts it. */
export function GroupInApp({ g }: { g: GroupFoundation }) {
  const colors = useColors();
  // The lessons the group has begun; the one it is on first.
  const begun = g.lessons.map((l, i) => ({ l, i })).filter(({ l }) => l.group_state !== 'not_yet' && l.homework_core > 0);
  const here = begun.findIndex(({ l }) => l.id === g.position.lesson_id);
  const [at, setAt] = useState(here >= 0 ? here : begun.length - 1);
  const now = begun[Math.min(at, begun.length - 1)];
  if (!now) return <EmptyState icon={NotebookPen} title="Nothing yet" message="Homework in the app shows here from the group’s first lesson." />;
  const rows = g.students.map((s) => ({ s, l: s.lessons[now.i] }));
  const done = rows.filter((r) => r.l?.homework?.done_in_app).length;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Step icon={ChevronLeft} label="The lesson before" disabled={at <= 0} onPress={() => setAt(at - 1)} />
        <View style={{ flex: 1, alignItems: 'center' }} accessibilityLiveRegion="polite">
          <Text variant="headline" style={{ color: colors.ink }}>
            Lesson {now.l.number}
          </Text>
          <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2, textAlign: 'center' }}>
            {plainText(now.l.title)}
          </Text>
        </View>
        <Step icon={ChevronRight} label="The lesson after" disabled={at >= begun.length - 1} onPress={() => setAt(at + 1)} />
      </View>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        {done} of {plural(rows.length, 'student')} done. Done means every exercise answered and every mistake revised.
      </Text>
      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14 }}>
        {rows.map(({ s, l }, i) => {
          const h = l?.homework as HomeworkProgress | undefined;
          const text = l?.taught_outside ? 'Taught before the app, nothing owed' : h ? progressLine(h) : 'Not known';
          const fine = !!h?.done_in_app;
          return (
            <View key={s.client_id} accessible accessibilityLabel={`${nameOf(s)}: ${text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <View style={{ flex: 1 }}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {nameOf(s)}
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {text}
                </Text>
              </View>
              {!l?.taught_outside && h && h.final > 0 && <Chip label={fine ? 'Done' : 'Partly'} tone={fine ? 'good' : 'watch'} />}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Step({ icon, label, disabled, onPress }: { icon: typeof X; label: string; disabled: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.line : colors.surface2, opacity: disabled ? 0.35 : 1 })}>
      <Icon as={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}
