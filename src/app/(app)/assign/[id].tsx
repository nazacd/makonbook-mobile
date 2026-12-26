import { router, useLocalSearchParams } from 'expo-router';
import { Check, Clock, LifeBuoy, Lock, LockOpen, Pencil, Trash2, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KIND_HUE, KIND_ICON } from '@/components/assignments/AssignmentCard';
import { QuestionTags, QuestionView, STATUS, useRichImages, WhenPicker, type RichImages } from '@/components/assignments/teacher';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { KIND, useAssignment, useAssignmentResults, useDeleteAssignment, useStudentWork, useUpdateAssignment, type AssignmentDetail, type AssignmentQuestion, type AssignmentResults, type QuestionStats, type StudentResult } from '@/lib/api/assignments';
import { useBookings } from '@/lib/api/bookings';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { agoRelative, dueLong, dueRelative } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { normalCase, parseClassName, teacherTitle } from '@/lib/groups';
import { testName } from '@/lib/practice/run';
import { schoolDate } from '@/lib/schedule';

// An assignment, for its teacher (the web's "/assignments/:id"): how the
// group did. The counts at the top, then the students (each one's result,
// opening their work), the questions (share right, which answers were picked,
// time) and the weakest skills. The teacher can change the dates, close it or
// reopen it, and delete it while nobody has started.

type Tab = 'students' | 'questions' | 'skills';
const SECTION = { math: 'Math', english: 'Reading & Writing' } as const;
const mmss = (s: number | null | undefined) => (s == null ? '—' : `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`);

export default function AssignmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const detail = useAssignment(id);
  const results = useAssignmentResults(id);
  const now = useNow();
  const [tab, setTab] = useState<Tab>('students');
  const [editing, setEditing] = useState(false);
  const [work, setWork] = useState<StudentResult | null>(null);
  const img = useRichImages(detail.data?.images);

  if (detail.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 14 }}>
        <Skeleton height={120} radius={20} />
        <Skeleton height={300} radius={20} />
      </View>
    );
  }
  if (detail.isError) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        <Notice tone="error" title="Couldn’t open this assignment" message={describeError(detail.error)} />
      </View>
    );
  }
  const d = detail.data;
  // The results carry the assignment's newest counts.
  const a = results.data?.assignment ?? d;
  const s = a.summary;
  const status = STATUS[a.status];
  const r = results.data;
  const hue = colors[KIND_HUE[d.kind]];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
          <Icon as={KIND_ICON[d.kind]} size={22} color={hue} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="title2" accessibilityRole="header" style={{ color: colors.title }}>
            {testName(a.title)}
          </Text>
          <View style={{ flexDirection: 'row' }}>
            <Chip label={status.text} tone={status.tone} />
          </View>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {KIND[d.kind].label} · {teacherTitle(parseClassName(d.group_name))}
            {d.status === 'scheduled' ? ` · opens ${dueLong(d.opens_at)} (${dueRelative(d.opens_at, now)})` : ''} · due {dueLong(a.due_at)} ({dueRelative(a.due_at, now)})
          </Text>
          {d.lesson && (
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              {d.lesson.unit_title} · {d.lesson.title}
            </Text>
          )}
          {d.test && (
            <Text variant="footnote" style={{ color: colors.ink3 }}>
              {testName(d.test.title)} · {d.test.sections.map((x) => SECTION[x]).join(' + ')}
            </Text>
          )}
          {!!a.instructions && (
            <Text variant="footnote" style={{ color: colors.ink2, marginTop: 4 }}>
              {a.instructions}
            </Text>
          )}
        </View>
      </View>
      <Actions d={{ ...d, ...a }} hasWork={s.done + s.in_progress > 0} onEdit={() => setEditing(true)} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Tile label="Done" value={`${s.done}/${s.students}`} bar={s.students ? s.done / s.students : 0} />
        <Tile label="Late" value={String(s.late)} color={s.late ? colors.bad : undefined} />
        <Tile label="In progress" value={String(s.in_progress)} />
        <Tile label="Average" value={d.kind === 'exam' ? (s.average_score != null ? String(Math.round(s.average_score)) : '—') : s.average_percent != null ? `${Math.round(s.average_percent)}%` : '—'} />
      </View>

      <SegmentedControl
        accessibilityLabel="Results by"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'students', label: r ? `Students · ${r.students.length}` : 'Students' },
          { value: 'questions', label: r ? `Questions · ${r.questions.length}` : 'Questions' },
          { value: 'skills', label: 'Skills' },
        ]}
      />
      {results.isPending ? <Skeleton height={300} radius={16} /> : results.isError ? <Notice tone="error" title="Couldn’t load the results" message={describeError(results.error)} /> : tab === 'students' ? <Students r={results.data} onOpen={setWork} now={now} /> : tab === 'questions' ? <Questions r={results.data} d={d} img={img} /> : <Skills r={results.data} />}

      {editing && <EditSheet d={{ ...d, ...a }} onClose={() => setEditing(false)} />}
      {work && <WorkSheet assignment={d} student={work} img={img} onClose={() => setWork(null)} />}
    </ScrollView>
  );
}

function Tile({ label, value, bar, color }: { label: string; value: string; bar?: number; color?: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flexGrow: 1, flexBasis: '45%', borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, gap: 4 }}>
      <Text variant="micro" style={{ color: colors.ink2 }}>
        {label}
      </Text>
      <Text variant="title2" style={{ color: color ?? colors.ink, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      {bar != null && <ProgressBar value={bar} height={5} />}
    </View>
  );
}

function Actions({ d, hasWork, onEdit }: { d: AssignmentDetail; hasWork: boolean; onEdit: () => void }) {
  const update = useUpdateAssignment(d.id);
  const remove = useDeleteAssignment();
  const closed = !!d.closed_at;
  const same = { title: d.title, instructions: d.instructions, opens_at: d.opens_at, due_at: d.due_at };
  const del = () =>
    confirm({
      title: `Delete “${d.title}”?`,
      message: 'Nobody has started it. Its notifications go too.',
      confirm: 'Delete',
      destructive: true,
      onConfirm: () => remove.mutate(d.id, { onSuccess: () => router.back(), onError: () => haptics.error() }),
    });
  const err = update.error ?? remove.error;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {d.status === 'scheduled' && <Button label="Open now" icon={LockOpen} onPress={() => update.mutate({ ...same, opens_at: new Date().toISOString(), closed })} loading={update.isPending} />}
        <Button label="Edit" variant="secondary" icon={Pencil} onPress={onEdit} />
        <Button label={closed ? 'Reopen' : 'Close'} variant="secondary" icon={closed ? LockOpen : Lock} onPress={() => update.mutate({ ...same, closed: !closed })} disabled={update.isPending} />
        {!hasWork && <Button label="Delete" variant="destructive" icon={Trash2} onPress={del} disabled={remove.isPending} />}
      </View>
      {err && <Notice tone="error" message={err instanceof ApiError && err.code === 'has_work' ? 'A student has started it: close it instead.' : describeError(err)} />}
    </View>
  );
}

function standingText(st: StudentResult, exam: boolean): { score: string; detail: string } {
  if (st.status === 'new') return { score: '—', detail: 'Not started' };
  if (st.status === 'in_progress' && !st.finished_at) return { score: '—', detail: 'Working on it' };
  if (exam)
    return {
      score: String(st.total_score ?? '—'),
      detail: Object.entries(st.scores ?? {})
        .map(([k, v]) => `${k === 'math' ? 'Math' : 'R&W'} ${v?.score ?? '—'}`)
        .join(' · '),
    };
  return { score: `${st.percent}%`, detail: `${st.correct} of ${st.total} right` };
}

function Students({ r, onOpen, now }: { r: AssignmentResults; onOpen: (s: StudentResult) => void; now: number }) {
  const colors = useColors();
  const exam = r.assignment.kind === 'exam';
  if (r.students.length === 0) return <EmptyState picture="emptyClasses" title="No students in this group yet" />;
  const order = { done: 0, in_progress: 1, new: 2 } as const;
  const list = [...r.students].sort((a, b) => order[a.status] - order[b.status] || a.last_name.localeCompare(b.last_name));
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}>
      {list.map((st, i) => {
        const t = standingText(st, exam);
        const done = !!st.finished_at;
        const state = done ? (st.late ? 'Late' : 'Done') : st.status === 'in_progress' ? 'Working' : 'Not started';
        const name = normalCase(`${st.first_name} ${st.last_name}`);
        const row = (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
            <Avatar kind="student" firstName={st.first_name} lastName={st.last_name} id={st.client_id} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink }}>
                {name}
              </Text>
              <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: st.late && done ? colors.bad : colors.ink3 }}>
                {done ? `${state} · ${agoRelative(st.finished_at!, now)} · ${t.detail}` : t.detail}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text variant="headline" style={{ color: !exam && st.passed === false ? colors.bad : colors.ink, fontVariant: ['tabular-nums'] }}>
                {t.score}
              </Text>
              {st.tries > 1 && (
                <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                  best {exam ? st.best : `${st.best}%`} · {st.tries} tries
                </Text>
              )}
            </View>
          </View>
        );
        // Finished work opens; the rest is only a line.
        return done ? (
          <Tappable key={st.client_id} onPress={() => onOpen(st)} radius={0} accessibilityRole="button" accessibilityLabel={`${name}: ${state}, ${t.score}. Opens their work`}>
            {row}
          </Tappable>
        ) : (
          <View key={st.client_id} accessible accessibilityLabel={`${name}: ${state}`}>
            {row}
          </View>
        );
      })}
    </View>
  );
}

const LETTERS = ['A', 'B', 'C', 'D'];

function Questions({ r, d, img }: { r: AssignmentResults; d: AssignmentDetail; img: RichImages }) {
  const colors = useColors();
  const [open, setOpen] = useState<string | null>(null);
  if (r.questions.length === 0) return <EmptyState picture="emptyAssignments" title="No answers yet" message="Per-question numbers appear once students finish." />;
  const byId = new Map(d.items.map((q) => [q.id, q]));
  return (
    <View style={{ gap: 10 }}>
      {r.questions.map((q) => {
        const share = q.answered ? q.correct / q.answered : null;
        const item = byId.get(q.question_id);
        const isOpen = open === q.question_id;
        const tone = share == null ? colors.ink3 : share >= 0.7 ? colors.good : share >= 0.4 ? colors.watch : colors.bad;
        return (
          <View key={`${q.question_id}-${q.position}`} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }}>
            <Pressable onPress={() => item && setOpen(isOpen ? null : q.question_id)} accessibilityRole="button" accessibilityState={item ? { expanded: isOpen } : undefined} accessibilityLabel={`Question ${q.position}: ${share == null ? 'no answers yet' : `${Math.round(share * 100)} percent right`}, ${q.correct} of ${q.answered}`} style={{ padding: 12, gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Number n={q.position} />
                <View style={{ flex: 1 }}>
                  <QuestionTags q={{ skill: q.skill, difficulty: q.difficulty, type: item?.type ?? 'mcq' }} />
                  {q.module != null && (
                    <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                      {SECTION[q.subject]} · Module {q.module}
                    </Text>
                  )}
                </View>
                <Text variant="headline" style={{ color: tone, fontVariant: ['tabular-nums'] }}>
                  {share == null ? '—' : `${Math.round(share * 100)}%`}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Distribution q={q} correct={item?.correct ?? null} />
                <View style={{ flex: 1 }} />
                <Icon as={Clock} size={12} color={colors.ink2} />
                <Text variant="caption" weight="medium" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                  {mmss(q.avg_seconds)}
                </Text>
              </View>
            </Pressable>
            {isOpen && item && (
              <View style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 12 }}>
                <QuestionView
                  q={item}
                  img={img}
                  side={(l) => (
                    <Text variant="caption" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                      {q.answers[l] ?? 0}
                    </Text>
                  )}
                />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** A question's number, on ink (or on the colour of how it went). */
function Number({ n, color }: { n: number; color?: string }) {
  const colors = useColors();
  return (
    <View style={{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: color ?? colors.ink }}>
      <Text variant="footnote" weight="bold" style={{ color: color ? '#ffffff' : colors.bg, fontVariant: ['tabular-nums'] }}>
        {n}
      </Text>
    </View>
  );
}

/** How many gave each answer: the right one in green. */
function Distribution({ q, correct }: { q: QuestionStats; correct: string | null }) {
  const colors = useColors();
  const keys = 'A' in q.answers || 'B' in q.answers ? [...LETTERS, 'blank'] : ['correct', 'wrong', 'blank'];
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {keys.map((k) => {
        const n = q.answers[k] ?? 0;
        const right = k === correct || k === 'correct';
        return (
          <View key={k} accessible accessibilityLabel={`${k}: ${n}`} style={{ height: 28, minWidth: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 7, borderWidth: 1, borderColor: right ? colors.good : colors.line, backgroundColor: right ? colors.goodTint : 'transparent', paddingHorizontal: 5 }}>
            {k === 'correct' ? <Icon as={Check} size={12} color={colors.good} /> : k === 'wrong' ? <Icon as={X} size={12} color={colors.ink2} /> : <Text variant="caption" style={{ color: right ? colors.good : colors.ink2 }}>{k === 'blank' ? '–' : k}</Text>}
            <Text variant="caption" style={{ color: right ? colors.good : colors.ink2, fontVariant: ['tabular-nums'] }}>
              {n}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Skills({ r }: { r: AssignmentResults }) {
  const colors = useColors();
  if (r.skills.length === 0) return <EmptyState picture="emptyAssignments" title="No answers yet" message="The weakest skills show once students finish." />;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, gap: 12 }}>
      {r.skills.map((s) => (
        <View key={s.skill} accessible accessibilityLabel={`${s.skill}: ${s.wrong} wrong of ${s.total}`} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink, flexShrink: 1 }}>
              {s.skill}
            </Text>
            <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
              {s.wrong} wrong of {s.total} · {s.total ? Math.round((100 * s.wrong) / s.total) : 0}%
            </Text>
          </View>
          <ProgressBar value={s.total ? s.wrong / s.total : 0} fill="fillBad" height={6} />
        </View>
      ))}
    </View>
  );
}

/** A sheet that rises from the bottom, with a title, a close button and its own scrolling. */
function Sheet({ title, subtitle, onClose, footer, children }: { title: string; subtitle?: string; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ModalSheet onClose={onClose} maxHeight="88%">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="title3" accessibilityRole="header" numberOfLines={1} style={{ color: colors.ink }}>
            {title}
          </Text>
          {subtitle && (
            <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2 }}>
              {subtitle}
            </Text>
          )}
        </View>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Icon as={X} size={20} color={colors.ink2} />
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: footer ? 16 : insets.bottom + 24, gap: 14 }}>
        {children}
      </ScrollView>
      {footer && <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 14, borderTopWidth: 1, borderTopColor: colors.line }}>{footer}</View>}
    </ModalSheet>
  );
}

function EditSheet({ d, onClose }: { d: AssignmentDetail; onClose: () => void }) {
  const colors = useColors();
  const update = useUpdateAssignment(d.id);
  const today = schoolDate(useNow());
  const [title, setTitle] = useState(d.title);
  const [instructions, setInstructions] = useState(d.instructions);
  const [opensAt, setOpensAt] = useState(d.opens_at);
  const [dueAt, setDueAt] = useState(d.due_at);
  const fields = update.error instanceof ApiError ? update.error.fields : undefined;
  const save = () => update.mutate({ title: title.trim(), instructions: instructions.trim(), opens_at: opensAt, due_at: dueAt, closed: !!d.closed_at }, { onSuccess: onClose, onError: () => haptics.error() });
  const label = (text: string) => (
    <Text variant="micro" style={{ color: colors.ink2 }}>
      {text}
    </Text>
  );
  return (
    <Sheet
      title="Edit the assignment"
      onClose={onClose}
      footer={
        <>
          <Button label="Cancel" variant="plain" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <Button label="Save" onPress={save} loading={update.isPending} disabled={!title.trim()} />
          </View>
        </>
      }>
      <View style={{ paddingTop: fieldTopRoom }}>
        <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} on="surface" />
      </View>
      <TextField label="Instructions" value={instructions} onChangeText={setInstructions} maxLength={2000} multiline on="surface" />
      {label('Opens')}
      <WhenPicker value={opensAt} onChange={setOpensAt} today={today} />
      {label('Deadline')}
      <WhenPicker value={dueAt} onChange={setDueAt} today={today} />
      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        Tashkent time. The questions can’t change once it is published.
      </Text>
      {update.isError && <Notice tone="error" message={fields ? Object.values(fields).join(' ') : describeError(update.error)} />}
    </Sheet>
  );
}

function WorkSheet({ assignment, student, img, onClose }: { assignment: AssignmentDetail; student: StudentResult; img: RichImages; onClose: () => void }) {
  const colors = useColors();
  const work = useStudentWork(assignment.id, student.client_id);
  const bookings = useBookings().on;
  const name = normalCase(`${student.first_name} ${student.last_name}`);
  const t = standingText(student, assignment.kind === 'exam');
  const a = work.data?.assessment;
  const attempt = work.data?.attempt;
  const own = useRichImages(a?.images);
  const shown = a ? own : img;
  return (
    <Sheet title={name} subtitle={`${testName(assignment.title)} · ${t.score} · ${t.detail}${student.late ? ' · late' : ''}`} onClose={onClose}>
      {bookings && (
        <Button
          label="Book support"
          icon={LifeBuoy}
          variant="tonal"
          onPress={() => {
            onClose();
            router.push({ pathname: '/support-bookings/new', params: { group: String(assignment.group_id), students: String(student.client_id) } });
          }}
        />
      )}
      {work.isPending ? (
        <>
          <Skeleton height={140} radius={16} />
          <Skeleton height={140} radius={16} />
        </>
      ) : work.isError ? (
        <Notice tone="error" message={describeError(work.error)} />
      ) : a ? (
        a.questions.map((q, i) => {
          const item = a.result?.items.find((x) => x.question_id === q.id);
          const full = { ...q, correct: q.correct ?? null, accepted: q.accepted ?? null, explanation: q.explanation ?? item?.explanation ?? '' } as AssignmentQuestion;
          return (
            <View key={q.id} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Number n={i + 1} color={item?.correct ? colors.good : colors.bad} />
                <View style={{ flex: 1 }}>
                  <QuestionTags q={full} />
                  {item && item.given == null && (
                    <Text variant="caption" style={{ color: colors.ink2 }}>
                      Left blank
                    </Text>
                  )}
                </View>
                <Icon as={Clock} size={12} color={colors.ink2} />
                <Text variant="caption" weight="medium" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                  {mmss(a.times?.[q.id])}
                </Text>
              </View>
              <QuestionView q={full} img={shown} given={item?.given ?? null} />
              {!!item?.note && (
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  The student reads: {item.note}
                </Text>
              )}
            </View>
          );
        })
      ) : attempt ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {attempt.sections.map((sec) => (
              <View key={sec} style={{ borderRadius: 10, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 6 }}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {SECTION[sec]} {attempt.scores[sec]?.score} / 800 · {attempt.scores[sec]?.raw} of {attempt.scores[sec]?.questions} right
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {attempt.answers.map((x) => (
              <View key={`${x.subject}-${x.module}-${x.position}`} accessible accessibilityLabel={`${SECTION[x.subject]} module ${x.module} question ${x.position}: ${x.answer ?? 'blank'}`} style={{ width: 62, alignItems: 'center', borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, paddingVertical: 5 }}>
                <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontSize: 10.5 }}>
                  {x.subject === 'math' ? 'M' : 'RW'}
                  {x.module}·{x.position}
                </Text>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {x.answer ?? '–'}
                </Text>
                <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontSize: 10.5, fontVariant: ['tabular-nums'] }}>
                  {mmss(x.seconds)}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
            Each answer with its time. The question-by-question picture of the group is on the Questions tab.
          </Text>
        </>
      ) : (
        <EmptyState picture="emptyAssignments" title="Nothing finished yet" />
      )}
    </Sheet>
  );
}
