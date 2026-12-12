import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { BookOpenCheck, CalendarClock, ClipboardCheck, Lock, RotateCcw, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { Text } from '@/components/Text';
import { useColors, type Hue } from '@/design/colors';
import { fonts } from '@/design/typography';
import { assignmentCovers } from '@/design/assets';
import type { AssignmentKind, StudentAssignment } from '@/lib/api/assignments';
import { dueLong, dueShort, tabOf } from '@/lib/assignments/format';
import { parseClassName } from '@/lib/groups';
import { SUBJECT_LABEL, testName } from '@/lib/practice/run';
import { relativeDay } from '@/lib/schedule';

// An assignment as a card (the web's AssignmentCard): who set it, its title,
// the deadline and the size as two tiles, what it covers, the teacher's note,
// and the action at the bottom. A finished one shows its first result, which
// is what the teacher sees; trying again is practice.

export const KIND_ICON: Record<AssignmentKind, LucideIcon> = { homework: BookOpenCheck, level_check: ClipboardCheck, exam: CalendarClock };
/** Each kind's colour, as on Home's categories. */
export const KIND_HUE: Record<AssignmentKind, Hue> = { homework: 'green', level_check: 'blue', exam: 'orange' };
/** The kind in an address: the same words as the web's paths, which notifications link to. */
export const KIND_SLUG: Record<AssignmentKind, string> = { homework: 'homework', level_check: 'level-checks', exam: 'exams' };
export const kindOfSlug = (slug: string): AssignmentKind | null => (Object.keys(KIND_SLUG) as AssignmentKind[]).find((k) => KIND_SLUG[k] === slug) ?? null;
export const assignedHref = (kind: AssignmentKind): Href => ({ pathname: '/assigned/[kind]', params: { kind: KIND_SLUG[kind] } });

/** Where an exam is taken: its mock test's page (the student chooses the assigned sections there). */
export const examHref = (a: StudentAssignment): Href => ({ pathname: '/practice/test/[code]', params: { code: a.test!.code } });

function Tile({ label, children }: { label: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, minHeight: 66, justifyContent: 'space-between', gap: 6, borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10 }}>
      <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
        {label}
      </Text>
      {children}
    </View>
  );
}

function Number({ value, of }: { value: string | number; of?: string }) {
  const colors = useColors();
  return (
    <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.ink, fontVariant: ['tabular-nums'] }}>
      {value}
      {of && (
        <Text variant="footnote" weight="semiBold" style={{ color: colors.ink2 }}>
          {' '}
          {of}
        </Text>
      )}
    </Text>
  );
}

export function AssignmentCard({ a, now, onStart, starting }: { a: StudentAssignment; now: number; /** Homework and level checks: start, continue or retake. */ onStart: () => void; starting: boolean }) {
  const colors = useColors();
  const tab = tabOf(a);
  const m = a.mine;
  const exam = a.kind === 'exam';
  const closed = a.status === 'closed';
  // Scheduled: shown locked until it opens (the clock opens it here without a refetch).
  const locked = a.status === 'scheduled' && Date.parse(a.opens_at) > now;
  const group = parseClassName(a.group_name).title;
  const overdue = a.status === 'overdue' && tab !== 'passed';

  const status: { text: string; tone: ChipTone } =
    tab === 'passed' ? (m.late ? { text: 'Late', tone: 'watch' } : { text: 'Finished', tone: 'good' }) : tab === 'run' ? { text: 'In progress', tone: 'primary' } : locked ? { text: 'Locked', tone: 'neutral' } : closed ? { text: 'Closed', tone: 'neutral' } : overdue ? { text: 'Overdue', tone: 'bad' } : { text: 'New', tone: 'info' };

  const covers = exam
    ? a.test!.sections.map((s) => ({ top: `${SUBJECT_LABEL[s]} · 2 modules`, title: testName(a.test!.title), count: `${a.test![s]} questions`, value: tab === 'passed' ? 1 : 0 }))
    : [
        {
          top: a.lesson ? a.lesson.unit_title : a.kind === 'level_check' ? 'Level check' : 'Homework',
          title: a.lesson ? a.lesson.title : a.subject === 'math' ? 'Math' : 'Reading & Writing',
          count: tab === 'passed' ? `${m.correct}/${m.total}` : `${a.questions} questions`,
          value: tab === 'passed' && m.total ? (m.correct ?? 0) / m.total : 0,
        },
      ];

  return (
    <Card tint={KIND_HUE[a.kind]}>
      {/* The kind leads: its colour, its word and its picture (the web's own, public/covers), then the title. */}
      <View accessible accessibilityLabel={`${testName(a.title)}, ${status.text}. ${group}`} style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon as={KIND_ICON[a.kind]} size={14} color={colors.ink2} />
            <Text variant="caption" weight="medium" numberOfLines={1} style={{ flex: 1, color: colors.ink2 }}>
              {tab === 'passed' && m.finished_at ? `Finished ${relativeDay(Date.parse(m.finished_at), now)} · ${group}` : group}
            </Text>
          </View>
          <Text variant="title3" numberOfLines={2} style={{ color: colors.ink }}>
            {testName(a.title)}
          </Text>
          <View style={{ alignSelf: 'flex-start' }}>
            <Chip label={status.text} tone={status.tone} />
          </View>
        </View>
        <Image source={assignmentCovers[a.kind]} style={{ width: 68, height: 68, marginTop: -4, marginRight: -4, opacity: locked ? 0.6 : 1 }} contentFit="contain" aria-hidden />
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        {tab === 'passed' ? (
          exam ? (
            <>
              <Tile label="Final score">
                <Number value={m.total_score ?? '—'} of={`of ${a.test!.sections.length * 800}`} />
              </Tile>
              <Tile label="Tries">
                <Number value={m.tries} />
              </Tile>
            </>
          ) : (
            <>
              <Tile label="Final score">
                <Number value={`${m.percent ?? 0}%`} />
              </Tile>
              <Tile label="Final result">
                <Number value={m.correct ?? '—'} of={`of ${m.total ?? a.questions}`} />
              </Tile>
            </>
          )
        ) : (
          <>
            <Tile label={locked ? 'Opens' : closed ? 'Was due' : overdue ? 'Was due' : 'Deadline'}>
              <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: overdue ? colors.bad : colors.ink, fontVariant: ['tabular-nums'] }}>
                {locked ? dueShort(a.opens_at, now) : dueLong(a.due_at)}
              </Text>
            </Tile>
            <Tile label="Questions">
              <Number value={a.questions} />
            </Tile>
          </>
        )}
      </View>

      <View style={{ gap: 8, marginTop: 10 }}>
        {covers.map((c) => (
          <View key={c.top} style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}>
            <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink2 }}>
              {c.top}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
              <Text variant="subhead" weight="semiBold" numberOfLines={1} style={{ flex: 1, color: colors.ink }}>
                {c.title}
              </Text>
              <Text variant="subhead" weight="semiBold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {c.count}
              </Text>
            </View>
            {tab === 'passed' && <ProgressBar value={c.value} fill={m.late ? 'fillWatch' : 'fillGood'} />}
          </View>
        ))}
        {!!a.instructions && (
          <Text variant="footnote" style={{ color: colors.ink2, paddingHorizontal: 2 }}>
            {a.instructions}
          </Text>
        )}
        {a.kind === 'level_check' && tab === 'passed' && (
          <Text variant="footnote" weight="semiBold" style={{ color: m.passed ? colors.good : colors.ink2, paddingHorizontal: 2 }}>
            {m.passed ? 'Passed: the lesson counts on your roadmap.' : '70% passes. Try again for practice.'}
          </Text>
        )}
        {m.tries > 1 && (
          <Text variant="caption" weight="medium" style={{ color: colors.ink3, paddingHorizontal: 2, fontVariant: ['tabular-nums'] }}>
            {m.tries} tries · best {exam ? m.best : `${m.best}%`}
          </Text>
        )}
      </View>

      <View style={{ marginTop: 14, gap: 8 }}>
        {locked ? (
          <Inactive icon={Lock} text={`Opens ${dueLong(a.opens_at)}`} />
        ) : closed && tab !== 'passed' && m.status !== 'in_progress' ? (
          <Inactive icon={Lock} text="Closed by your teacher" />
        ) : tab === 'passed' ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              label="See details"
              style={{ flex: 1 }}
              onPress={() => (exam ? router.push({ pathname: '/practice/result/[id]', params: { id: m.attempt_id! } }) : router.push({ pathname: '/assessment/[id]', params: { id: m.assessment_id! } }))}
            />
            <Button label="Retake" variant="secondary" icon={RotateCcw} style={{ flex: 1 }} loading={starting} disabled={!exam && closed} onPress={() => (exam ? router.push(examHref(a)) : onStart())} />
          </View>
        ) : exam ? (
          <Button label={`Open ${testName(a.test!.title)}`} onPress={() => router.push(examHref(a))} />
        ) : (
          <Button label={tab === 'run' ? 'Continue' : 'Let’s start'} onPress={onStart} loading={starting} />
        )}
        {exam && tab !== 'passed' && !locked && !closed && (
          <Text variant="caption" weight="medium" style={{ color: colors.ink3, textAlign: 'center' }}>
            Take {a.test!.sections.length === 2 ? 'the full test' : SUBJECT_LABEL[a.test!.sections[0]!]} there: that is what your teacher set.
          </Text>
        )}
      </View>
    </Card>
  );
}

function Inactive({ icon, text }: { icon: LucideIcon; text: string }) {
  const colors = useColors();
  return (
    <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, backgroundColor: colors.surface2, paddingHorizontal: 16 }}>
      <Icon as={icon} size={16} color={colors.ink2} />
      <Text variant="callout" weight="bold" style={{ color: colors.ink2 }}>
        {text}
      </Text>
    </View>
  );
}
