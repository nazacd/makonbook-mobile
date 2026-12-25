import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, Minus, Plus, Replace, Shuffle, Trash2, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KIND_HUE, KIND_ICON } from '@/components/assignments/AssignmentCard';
import { QuestionTags, QuestionView, tashkent, useRichImages, WhenPicker, type RichImages } from '@/components/assignments/teacher';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ModalSheet } from '@/components/ModalSheet';
import { Notice } from '@/components/Notice';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Skeleton } from '@/components/States';
import { groupTitle } from '@/components/TeacherGroupRow';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { fieldTopRoom, TextField } from '@/components/TextField';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { drawQuestions, useCreateAssignment, useTeacherCurriculum, useTeacherQuestions, useTeacherTaxonomy, type AssignmentKind, type AssignmentQuestion, type CurriculumCourse, type DrawInput, type ImageLinks, type Mix } from '@/lib/api/assignments';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { OLD_FOUNDATION_ID, useFoundationMap } from '@/lib/api/foundation';
import { useMe } from '@/lib/api/queries';
import type { Group } from '@/lib/api/types';
import { parseClassName } from '@/lib/groups';
import { useCatalog } from '@/lib/practice/hooks';
import { testName } from '@/lib/practice/run';
import type { Subject } from '@/lib/practice/types';
import { schoolDate } from '@/lib/schedule';

// A new assignment (teachers; the web's "/assignments/new"): work with a
// deadline for a group, in four steps: 1. the group and the kind; 2. where
// the questions come from (a curriculum lesson, skills and a mix, or a mock
// test); 3. the questions themselves, drawn from the approved bank, to swap
// or remove one by one; 4. the title, instructions and dates. Every student
// of the group gets the same set and a notification.

type Source = 'curriculum' | 'custom';
type Step = 1 | 2 | 3 | 4;
const LABELS: Record<Step, string> = { 1: 'Group', 2: 'Source', 3: 'Questions', 4: 'Details' };
const SECTION = { full: 'Full test', math: 'Math', english: 'Reading & Writing' } as const;

const KINDS: { kind: AssignmentKind; label: string; text: string }[] = [
  { kind: 'homework', label: 'Homework', text: 'A practice set: from a lesson, or your own pick of skills.' },
  { kind: 'level_check', label: 'Level check', text: 'A lesson’s check: passing it at 70% counts on their roadmap.' },
  { kind: 'exam', label: 'Exam', text: 'A mock test, full or one section, timed like the SAT.' },
];

/** The course a group's name and discipline point to, e.g. "math-pre-sat". */
function courseOf(g: Group | undefined): string | null {
  if (!g) return null;
  const n = parseClassName(g.name, g.discipline);
  if (!n.subject) return null;
  const level = n.level === 'presat' ? 'pre-sat' : (n.level ?? 'foundation');
  return `${n.subject === 'Math' ? 'math' : 'english'}-${level}`;
}

/** The day three days after `today`, at 18:00 in Tashkent. */
function defaultDue(today: string): string {
  const day = new Date(Date.parse(`${today}T00:00:00Z`) + 3 * 86_400_000).toISOString().slice(0, 10);
  return tashkent(day, '18:00');
}

export default function NewAssignment() {
  const params = useLocalSearchParams<{ group?: string; kind?: AssignmentKind; source?: Source }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const groups = useMe().data?.groups ?? [];
  const curriculum = useTeacherCurriculum();
  // While the new Foundation course is on, the old Foundation roadmap's lessons aren't offered (spec 41.5).
  const foundationOn = useFoundationMap().isSuccess;
  const catalog = useCatalog();
  const create = useCreateAssignment();
  // The moment the form was opened: "now" for its dates, kept still while it is filled in.
  const [startedAt] = useState(() => Date.now());
  const today = schoolDate(startedAt);

  const [step, setStep] = useState<Step>(1);
  const [groupId, setGroupId] = useState<number | null>(() => Number(params.group) || (groups.length === 1 ? groups[0]!.id : null));
  const group = groups.find((g) => g.id === groupId);
  const [kind, setKind] = useState<AssignmentKind>(params.kind ?? 'homework');
  const [source, setSource] = useState<Source>(params.source ?? 'curriculum');
  const [pickedCourse, setCourse] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [setIndex, setSetIndex] = useState(0);
  const [subject, setSubject] = useState<Subject>('math');
  const [skills, setSkills] = useState<string[]>([]);
  const [mix, setMix] = useState<Mix>({ easy: 4, medium: 4, hard: 2 });
  const [test, setTest] = useState<string | null>(null);
  const [sections, setSections] = useState<'full' | Subject>('full');
  const [items, setItems] = useState<AssignmentQuestion[]>([]);
  const [links, setLinks] = useState<ImageLinks>({});
  const [drawing, setDrawing] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [opensLater, setOpensLater] = useState(false);
  const [opensAt, setOpensAt] = useState(() => tashkent(today, '08:00'));
  const [dueAt, setDueAt] = useState(() => defaultDue(today));
  const img = useRichImages(links);

  // The course picked, else the group's own, else the first.
  const courses = (curriculum.data ?? []).filter((x) => !(foundationOn && x.id === OLD_FOUNDATION_ID));
  const groupCourse = courseOf(group);
  const course = pickedCourse ?? courses.find((x) => x.id === groupCourse)?.id ?? courses[0]?.id ?? null;
  const c = courses.find((x) => x.id === course);
  const lessons = c?.units.flatMap((u) => u.lessons) ?? [];
  const lesson = lessons.find((l) => l.id === lessonId);
  const published = (catalog.data ?? []).filter((t) => t.version != null);
  const chosenTest = published.find((t) => t.code === test);
  const fromLesson = kind === 'level_check' || (kind === 'homework' && source === 'curriculum');
  const effectiveSubject: Subject = fromLesson ? (c?.subject ?? 'math') : subject;
  const ready2 = kind === 'exam' ? !!chosenTest : fromLesson ? !!lesson && (kind === 'level_check' || !!lesson.homework[setIndex]) : skills.length > 0 && mix.easy + mix.medium + mix.hard > 0;

  async function draw(ids?: string[]) {
    setDrawing(true);
    setDrawError(null);
    const body: DrawInput = ids ? { subject: effectiveSubject, question_ids: ids } : fromLesson ? { group_id: groupId ?? undefined, course: course!, lesson_id: lessonId!, ...(kind === 'homework' ? { homework_index: setIndex } : {}) } : { group_id: groupId ?? undefined, subject, skills, mix };
    try {
      const r = await drawQuestions(body);
      setItems(r.items);
      setLinks((x) => ({ ...x, ...r.images }));
    } catch (e) {
      setDrawError(e instanceof ApiError && e.code === 'no_questions' ? 'The bank has no approved questions for this yet. Pick other skills or another lesson.' : describeError(e));
    } finally {
      setDrawing(false);
    }
  }

  const defaultTitle = kind === 'exam' ? (chosenTest ? testName(chosenTest.title) : '') : kind === 'level_check' ? (lesson ? `${lesson.title} · Level check` : '') : source === 'curriculum' ? (lesson?.homework[setIndex]?.title ?? '') : `Homework: ${skills.slice(0, 2).join(', ')}${skills.length > 2 ? ` +${skills.length - 2}` : ''}`;
  const go = (to: Step) => {
    if (to === 3 && kind !== 'exam') void draw();
    if (to === 4 && !title) setTitle(defaultTitle);
    setStep(to);
  };
  const next = () => go(step === 2 && kind === 'exam' ? 4 : ((step + 1) as Step));
  const back = () => setStep(step === 4 && kind === 'exam' ? 2 : ((step - 1) as Step));

  const fields = create.error instanceof ApiError ? create.error.fields : undefined;
  const publish = () => {
    if (!groupId) return;
    create.mutate(
      {
        group_id: groupId,
        kind,
        title: title.trim() || defaultTitle,
        instructions: instructions.trim(),
        ...(opensLater ? { opens_at: opensAt } : {}),
        due_at: dueAt,
        ...(kind === 'exam'
          ? { test: test!, sections: sections === 'full' ? (['english', 'math'] as Subject[]).filter((s) => chosenTest![s] > 0) : [sections] }
          : { question_ids: items.map((q) => q.id), ...(fromLesson ? { course: course!, lesson_id: lessonId!, ...(kind === 'homework' ? { homework_index: setIndex } : {}) } : { subject, skills, mix }) }),
      },
      {
        onSuccess: (a) => {
          haptics.success();
          // The new assignment's own page, in place of this form.
          router.replace({ pathname: '/assign/[id]', params: { id: a.id } });
        },
        onError: () => haptics.error(),
      },
    );
  };

  const canContinue = step === 1 ? !!groupId : step === 2 ? ready2 : step === 3 ? items.length > 0 && !drawing : true;
  const dueBad = Date.parse(dueAt) <= (opensLater ? Date.parse(opensAt) : startedAt);
  const shownSteps = (kind === 'exam' ? [1, 2, 4] : [1, 2, 3, 4]) as Step[];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={() => router.back()} hitSlop={6} accessibilityRole="button" accessibilityLabel="Close: nothing is published" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon as={X} size={22} color={colors.ink} />
        </Pressable>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.title, flex: 1 }}>
          New assignment
        </Text>
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${shownSteps.indexOf(step) + 1} of ${shownSteps.length}: ${LABELS[step]}`} style={{ flexDirection: 'row', gap: 4, paddingRight: 4 }}>
          {shownSteps.map((s, i) => (
            <View key={s} style={{ minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: s === step ? colors.primary : s < step ? colors.accentTint : colors.surface2 }}>
              {s < step ? (
                <Icon as={Check} size={13} color={colors.accent} strokeWidth={3} />
              ) : (
                <Text variant="caption" style={{ color: s === step ? colors.onPrimary : colors.ink3 }}>
                  {i + 1}
                </Text>
              )}
            </View>
          ))}
        </View>
      </View>

      {/* A new scroll for each step: it starts at its top. */}
      <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        {step === 1 && (
          <>
            <Section title="Which group?">
              {groups.length === 0 ? <Notice tone="info" message="Your groups appear once you teach one in HolliHop." /> : groups.map((g) => <Option key={g.id} on={g.id === groupId} onPress={() => setGroupId(g.id)} title={groupTitle(g)} text={`${g.office} · ${g.schedule[0] ? `${g.schedule[0].begin_time}, ${g.schedule[0].weekdays.join(' ')}` : 'no schedule'}`} />)}
            </Section>
            <Section title="What kind?">
              {KINDS.map((k) => {
                const on = kind === k.kind;
                return (
                  <Tappable key={k.kind} onPress={() => setKind(k.kind)} radius={16} surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : colors.surface, padding: 12 }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${k.label}. ${k.text}`}>
                    <View style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 }}>
                      <Icon as={KIND_ICON[k.kind]} size={20} color={colors[KIND_HUE[k.kind]]} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="headline" style={{ color: on ? colors.accent : colors.ink }}>
                        {k.label}
                      </Text>
                      <Text variant="footnote" style={{ color: colors.ink2 }}>
                        {k.text}
                      </Text>
                    </View>
                  </Tappable>
                );
              })}
            </Section>
          </>
        )}

        {step === 2 && kind === 'exam' && (
          <Section title="Which mock test?">
            {catalog.isPending ? (
              <Skeleton height={120} radius={16} />
            ) : published.length === 0 ? (
              <Notice tone="info" message="No mock test is published yet." />
            ) : (
              <>
                {published.map((t) => (
                  <Option key={t.code} on={test === t.code} onPress={() => setTest(t.code)} title={testName(t.title)} text={`${t.questions} questions`} />
                ))}
                {chosenTest && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(['full', 'english', 'math'] as const).map((s) => {
                      const off = s !== 'full' && chosenTest[s] === 0;
                      const on = sections === s;
                      return (
                        <Tappable key={s} onPress={() => setSections(s)} disabled={off} radius={12} style={{ flex: 1, opacity: off ? 0.4 : 1 }} surfaceStyle={{ borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : colors.surface, paddingHorizontal: 10, paddingVertical: 8 }} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: off }} accessibilityLabel={`${SECTION[s]}, ${s === 'full' ? chosenTest.questions : chosenTest[s]} questions`}>
                          <Text variant="footnote" weight="bold" numberOfLines={1} style={{ color: on ? colors.accent : colors.ink }}>
                            {s === 'english' ? 'R&W' : SECTION[s]}
                          </Text>
                          <Text variant="caption" weight="medium" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                            {s === 'full' ? chosenTest.questions : chosenTest[s]} questions
                          </Text>
                        </Tappable>
                      );
                    })}
                  </View>
                )}
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  Students take it as the mock test itself. Their first attempt finished after it opens counts; retakes are practice.
                </Text>
              </>
            )}
          </Section>
        )}

        {step === 2 && kind !== 'exam' && (
          <>
            {kind === 'homework' && (
              <SegmentedControl
                accessibilityLabel="Where the questions come from"
                value={source}
                onChange={setSource}
                options={[
                  { value: 'curriculum', label: 'From a lesson' },
                  { value: 'custom', label: 'Pick skills' },
                ]}
              />
            )}
            {fromLesson && foundationOn && groupCourse === OLD_FOUNDATION_ID && (
              <Notice tone="info" message="This group studies the new Foundation Math course: its homework, checkpoints and month tests have due dates on the website, in the group’s Foundation tab. A lesson of another course can still be set here." />
            )}
            {fromLesson ? (
              <LessonPicker
                courses={courses}
                loading={curriculum.isPending}
                error={curriculum.error}
                course={course}
                setCourse={(x) => {
                  setCourse(x);
                  setLessonId(null);
                }}
                lessonId={lessonId}
                setLessonId={(x) => {
                  setLessonId(x);
                  setSetIndex(0);
                }}
                groupCourse={groupCourse}
              />
            ) : (
              <SkillPicker
                subject={subject}
                setSubject={(x) => {
                  setSubject(x);
                  setSkills([]);
                }}
                skills={skills}
                setSkills={setSkills}
                mix={mix}
                setMix={setMix}
              />
            )}
            {fromLesson && lesson && kind === 'homework' && (
              <Section title="Which homework set?">
                {lesson.homework.map((h) => (
                  <Option key={h.index} on={setIndex === h.index} onPress={() => setSetIndex(h.index)} title={h.title} text={`${h.questions} questions · ${h.difficulty} · ${h.skills.join(', ')}`} />
                ))}
              </Section>
            )}
            {fromLesson && lesson && kind === 'level_check' && (
              <Notice tone="info" message={`${lesson.level_check.questions} questions: ${lesson.level_check.mix.easy} easy, ${lesson.level_check.mix.medium} medium, ${lesson.level_check.mix.hard} hard, on ${lesson.level_check.skills.join(', ')}. 70% passes, and a pass counts on the student’s roadmap.`} />
            )}
          </>
        )}

        {step === 3 && <Review items={items} drawing={drawing} error={drawError} img={img} subject={effectiveSubject} onRedraw={() => void draw()} onSet={(ids) => void draw(ids)} onRemove={(id) => setItems(items.filter((q) => q.id !== id))} />}

        {step === 4 && (
          <>
            <View style={{ paddingTop: fieldTopRoom }}>
              <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} placeholder={defaultTitle} error={fields?.title} on="bg" />
            </View>
            <TextField label="Instructions (optional)" value={instructions} onChangeText={setInstructions} maxLength={2000} multiline on="bg" />
            <Section title="Opens">
              <SegmentedControl
                accessibilityLabel="When it opens"
                value={opensLater ? 'later' : 'now'}
                onChange={(v) => setOpensLater(v === 'later')}
                options={[
                  { value: 'now', label: 'Now' },
                  { value: 'later', label: 'Later' },
                ]}
              />
              {opensLater && <WhenPicker value={opensAt} onChange={setOpensAt} today={today} />}
              <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                Students see it, and get a notification, once it opens.
              </Text>
            </Section>
            <Section title="Deadline">
              <WhenPicker value={dueAt} onChange={setDueAt} today={today} />
              <Text variant="caption" weight="medium" style={{ color: dueBad ? colors.bad : colors.ink3 }}>
                {dueBad ? 'The deadline must be after it opens.' : 'Tashkent time. Work after it is still taken, marked late.'}
              </Text>
            </Section>
            <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 12 }}>
              <Text variant="subhead" style={{ color: colors.ink2 }}>
                <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
                  {title || defaultTitle || 'Untitled'}
                </Text>
                {` · ${KINDS.find((k) => k.kind === kind)!.label} · ${kind === 'exam' ? (chosenTest ? (sections === 'full' ? chosenTest.questions : chosenTest[sections]) : 0) : items.length} questions · for ${group ? groupTitle(group) : '—'}. Every student of the group gets a notification.`}
              </Text>
            </View>
            {create.isError && <Notice tone="error" title="Couldn’t publish it" message={fields ? Object.values(fields).join(' ') : describeError(create.error)} />}
          </>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg }}>
        {step > 1 && <Button label="Back" variant="plain" icon={ArrowLeft} onPress={back} />}
        <View style={{ flex: 1 }}>{step < 4 ? <Button label="Continue" onPress={next} disabled={!canContinue} /> : <Button label="Publish to the group" icon={Check} onPress={publish} loading={create.isPending} disabled={dueBad} />}</View>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ gap: 10 }}>
      <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink2 }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** A choice among a few: its title, a line under it, and a mark when it is the one. */
function Option({ on, onPress, title, text }: { on: boolean; onPress: () => void; title: string; text: string }) {
  const colors = useColors();
  return (
    <Tappable onPress={onPress} radius={16} surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : colors.surface, paddingHorizontal: 14, paddingVertical: 10 }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${title}. ${text}`}>
      <View style={{ flex: 1 }}>
        <Text variant="headline" numberOfLines={2} style={{ color: on ? colors.accent : colors.ink }}>
          {title}
        </Text>
        <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2 }}>
          {text}
        </Text>
      </View>
      <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 0 : 2, borderColor: colors.lineStrong, backgroundColor: on ? colors.primary : 'transparent' }}>{on && <Icon as={Check} size={13} color={colors.onPrimary} strokeWidth={3} />}</View>
    </Tappable>
  );
}

function LessonPicker({ courses, loading, error, course, setCourse, lessonId, setLessonId, groupCourse }: { courses: CurriculumCourse[]; loading: boolean; error: unknown; course: string | null; setCourse: (c: string) => void; lessonId: string | null; setLessonId: (l: string) => void; groupCourse: string | null }) {
  const colors = useColors();
  if (loading) return <Skeleton height={140} radius={16} />;
  if (error) return <Notice tone="error" message={describeError(error)} />;
  if (courses.length === 0) return <Notice tone="info" message="No curriculum is loaded on the server yet. Pick skills instead." />;
  const c = courses.find((x) => x.id === course);
  return (
    <>
      <Section title="Course">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {courses.map((x) => (
            <Chip key={x.id} label={`${x.title}${x.id === groupCourse ? ' (this group’s)' : ''}`} selected={x.id === course} onPress={() => setCourse(x.id)} />
          ))}
        </ScrollView>
      </Section>
      <Section title="Lesson">
        {c?.units.map((u, ui) => (
          <View key={u.id} style={{ gap: 6 }}>
            <Text variant="footnote" weight="bold" style={{ color: colors.ink2 }}>
              {ui + 1}. {u.title} · {u.university}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {u.lessons.map((l) => (
                <Chip key={l.id} label={l.title} selected={l.id === lessonId} onPress={() => setLessonId(l.id)} />
              ))}
            </View>
          </View>
        ))}
      </Section>
    </>
  );
}

function SkillPicker({ subject, setSubject, skills, setSkills, mix, setMix }: { subject: Subject; setSubject: (s: Subject) => void; skills: string[]; setSkills: (s: string[]) => void; mix: Mix; setMix: (m: Mix) => void }) {
  const colors = useColors();
  const taxonomy = useTeacherTaxonomy();
  const domains = taxonomy.data?.subjects[subject] ?? [];
  const toggle = (s: string) => setSkills(skills.includes(s) ? skills.filter((x) => x !== s) : [...skills, s]);
  const total = mix.easy + mix.medium + mix.hard;
  return (
    <>
      <SegmentedControl
        accessibilityLabel="Subject"
        value={subject}
        onChange={setSubject}
        options={[
          { value: 'math', label: 'Math' },
          { value: 'english', label: 'Reading & Writing' },
        ]}
      />
      <Section title={`Skills${skills.length ? ` · ${skills.length} chosen` : ''}`}>
        {taxonomy.isPending ? (
          <Skeleton height={200} radius={16} />
        ) : (
          domains.map((d) => (
            <View key={d.domain} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Text variant="caption" style={{ color: colors.ink2, paddingVertical: 4 }}>
                {d.domain}
              </Text>
              {d.skills.map((s) => {
                const on = skills.includes(s.skill);
                return (
                  <Pressable key={s.skill} onPress={() => toggle(s.skill)} disabled={s.total === 0} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: s.total === 0 }} accessibilityLabel={`${s.skill}, ${s.total} questions: ${s.easy} easy, ${s.medium} medium, ${s.hard} hard`} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: s.total === 0 ? 0.4 : 1 }}>
                    <View style={{ width: 20, height: 20, borderRadius: 5, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 0 : 2, borderColor: colors.lineStrong, backgroundColor: on ? colors.primary : 'transparent' }}>{on && <Icon as={Check} size={13} color={colors.onPrimary} strokeWidth={3} />}</View>
                    <Text variant="subhead" weight={on ? 'bold' : 'medium'} style={{ color: on ? colors.accent : colors.ink, flex: 1 }}>
                      {s.skill}
                    </Text>
                    <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                      {s.total}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </Section>
      <Section title={`How many · ${total}`}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['easy', 'medium', 'hard'] as const).map((d) => (
            <View key={d} style={{ flex: 1, alignItems: 'center', gap: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingVertical: 10 }}>
              <Text variant="caption" style={{ color: colors.ink2, textTransform: 'capitalize' }}>
                {d}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Stepper icon={Minus} label={`One fewer ${d}`} onPress={() => setMix({ ...mix, [d]: Math.max(0, mix[d] - 1) })} disabled={mix[d] <= 0} />
                <Text variant="title3" style={{ color: colors.ink, minWidth: 24, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                  {mix[d]}
                </Text>
                <Stepper icon={Plus} label={`One more ${d}`} onPress={() => setMix({ ...mix, [d]: Math.min(30, mix[d] + 1) })} disabled={total >= 60} />
              </View>
            </View>
          ))}
        </View>
      </Section>
    </>
  );
}

function Stepper({ icon, label, onPress, disabled }: { icon: typeof Plus; label: string; onPress: () => void; disabled: boolean }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent', opacity: disabled ? 0.4 : 1 })}>
      <Icon as={icon} size={15} color={colors.ink} />
    </Pressable>
  );
}

function Review({ items, drawing, error, img, subject, onRedraw, onSet, onRemove }: { items: AssignmentQuestion[]; drawing: boolean; error: string | null; img: RichImages; subject: Subject; onRedraw: () => void; onSet: (ids: string[]) => void; onRemove: (id: string) => void }) {
  const colors = useColors();
  const [swap, setSwap] = useState<AssignmentQuestion | 'add' | null>(null);
  const ids = items.map((q) => q.id);
  return (
    <>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
          {items.length} questions
        </Text>
        , easy to hard, the same for every student. Swap or remove any; questions the group hasn’t had come first.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Add" variant="secondary" icon={Plus} onPress={() => setSwap('add')} disabled={drawing || items.length >= 60} />
        <Button label="Draw again" variant="secondary" icon={Shuffle} onPress={onRedraw} disabled={drawing} />
        {drawing && items.length > 0 && <ActivityIndicator color={colors.accent} accessibilityLabel="Updating" />}
      </View>
      {error && <Notice tone="error" message={error} />}
      {drawing && items.length === 0 ? (
        [0, 1, 2].map((i) => <Skeleton key={i} height={160} radius={16} />)
      ) : (
        <View style={{ gap: 12, opacity: drawing ? 0.6 : 1 }}>
          {items.map((q, i) => (
            <View key={q.id} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink }}>
                  <Text variant="footnote" weight="bold" style={{ color: colors.bg, fontVariant: ['tabular-nums'] }}>
                    {i + 1}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <QuestionTags q={q} />
                </View>
                <Pressable onPress={() => setSwap(q)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Swap question ${i + 1}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 6 }}>
                  <Icon as={Replace} size={15} color={colors.accent} />
                  <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
                    Swap
                  </Text>
                </Pressable>
                <Pressable onPress={() => onRemove(q.id)} disabled={items.length <= 1} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Remove question ${i + 1}`} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', opacity: items.length <= 1 ? 0.3 : 1 }}>
                  <Icon as={Trash2} size={16} color={colors.ink2} />
                </Pressable>
              </View>
              <QuestionView q={q} img={img} />
            </View>
          ))}
        </View>
      )}
      {swap && (
        <QuestionPicker
          subject={subject}
          skill={swap === 'add' ? undefined : swap.skill}
          difficulty={swap === 'add' ? undefined : (swap.difficulty ?? undefined)}
          exclude={ids}
          title={swap === 'add' ? 'Add a question' : 'Swap the question'}
          onClose={() => setSwap(null)}
          onPick={(id) => {
            onSet(swap === 'add' ? [...ids, id] : ids.map((x) => (x === swap.id ? id : x)));
            setSwap(null);
          }}
        />
      )}
    </>
  );
}

/** The approved bank, to pick one question from: by skill and difficulty, or by words. */
function QuestionPicker({ subject, skill, difficulty: startDifficulty, exclude, title, onPick, onClose }: { subject: Subject; skill?: string; difficulty?: 'easy' | 'medium' | 'hard'; exclude: string[]; title: string; onPick: (id: string) => void; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [difficulty, setDifficulty] = useState(startDifficulty);
  const list = useTeacherQuestions({ subject, ...(skill ? { skill } : {}), ...(difficulty ? { difficulty } : {}), ...(q.trim().length >= 2 ? { q: q.trim() } : {}) });
  const found = (list.data?.questions ?? []).filter((x) => !exclude.includes(x.id));
  return (
    <ModalSheet onClose={onClose} height="80%">
      <View style={{ paddingHorizontal: 16, paddingVertical: 10, gap: 10 }}>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
          {title}
        </Text>
        {skill && (
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {skill}
          </Text>
        )}
        <TextField label="Search the questions" value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} on="surface" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Any" selected={!difficulty} onPress={() => setDifficulty(undefined)} />
          {(['easy', 'medium', 'hard'] as const).map((d) => (
            <Chip key={d} label={d[0]!.toUpperCase() + d.slice(1)} selected={difficulty === d} onPress={() => setDifficulty(d)} />
          ))}
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 8 }}>
        {list.isPending ? (
          <Skeleton height={160} radius={16} />
        ) : list.isError ? (
          <Notice tone="error" message={describeError(list.error)} />
        ) : found.length === 0 ? (
          <Text variant="subhead" style={{ color: colors.ink2, paddingVertical: 16 }}>
            No other approved question matches.
          </Text>
        ) : (
          found.map((x) => (
            <Tappable key={x.id} onPress={() => onPick(x.id)} radius={14} surfaceStyle={{ borderWidth: 1, borderColor: colors.line, padding: 12, gap: 4 }} accessibilityRole="button" accessibilityLabel={`${x.skill}. ${x.preview}`}>
              <QuestionTags q={x} />
              <Text variant="subhead" numberOfLines={3} style={{ color: colors.ink }}>
                {x.preview}
              </Text>
            </Tappable>
          ))
        )}
      </ScrollView>
    </ModalSheet>
  );
}
