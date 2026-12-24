import { BookOpenCheck, CalendarClock, CheckCircle2, ClipboardCheck, Dumbbell, Flame, NotebookPen, Plus, RotateCcw, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip, type ChipTone } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Section } from '@/components/lesson/Parts';
import { ProgressBar } from '@/components/Progress';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useStartAttempt, type LessonDetail, type PracticeKind, type PracticeStatus } from '@/lib/api/foundation';
import { dueLong } from '@/lib/assignments/format';
import { useNow } from '@/lib/clock';

import { openAttempt } from './route';

// A lesson's Practice part (the web's LessonPractice; spec 41.8): warm-up,
// class work, the level check, the homework (core and extra), and more
// practice after a level check with wrong answers. Each says where the
// student stands (not started, x of y done, done with the score, the level
// check's best and whether it is passed) and its due date, and starts or goes
// on with it (foundation/attempts/[id]). The lesson is done when the level
// check is passed and the core homework is finished.

type Row = { kind: PracticeKind; icon: LucideIcon; title: string; detail: string; n: number };

export function LessonPractice({ d, taughtOutside = false }: { d: LessonDetail; /** The group was taught it before the app: nothing is owed here. */ taughtOutside?: boolean }) {
  const colors = useColors();
  const p = d.lesson.practice;
  const pass = Math.round(p.level_check.pass * 100);
  const progress = d.progress;
  const now = useNow();
  const start = useStartAttempt();
  const [startedKind, setStartedKind] = useState<PracticeKind | null>(null);
  const begin = (kind: PracticeKind) => {
    setStartedKind(kind);
    start.mutate({ kind, place: d.lesson.id }, { onSuccess: (a) => openAttempt(a.id) });
  };
  const lc = progress?.level_check;
  const core = progress?.homework_core;
  const status = (k: PracticeKind): PracticeStatus | undefined => progress?.practice[k];
  const lastLevelCheck = [...(d.attempts ?? [])].reverse().find((x) => x.kind === 'level_check' && x.finished_at);
  const moreOffered = !!lastLevelCheck && lastLevelCheck.correct != null && lastLevelCheck.total != null && lastLevelCheck.correct < lastLevelCheck.total;

  const rows: Row[] = [
    { kind: 'warm_up' as const, icon: Flame, title: 'Warm-up', detail: `${p.warm_up.length} questions from earlier lessons`, n: p.warm_up.length },
    { kind: 'classwork' as const, icon: Dumbbell, title: 'Class work', detail: `${p.classwork.length} exercises, from easy to hard`, n: p.classwork.length },
    { kind: 'level_check' as const, icon: ClipboardCheck, title: 'Level check', detail: `${p.level_check.items.length} questions, ${pass}% to pass`, n: p.level_check.items.length },
    { kind: 'homework_core' as const, icon: BookOpenCheck, title: 'Homework', detail: `${p.homework_core.length} exercises`, n: p.homework_core.length },
    { kind: 'homework_extra' as const, icon: Plus, title: 'Extra homework', detail: `${p.homework_extra.length} harder exercises, if you want more`, n: p.homework_extra.length },
  ].filter((r) => r.n > 0);
  if (moreOffered || status('extra_practice')) rows.splice(rows.findIndex((r) => r.kind === 'level_check') + 1, 0, { kind: 'extra_practice', icon: Sparkles, title: 'More practice', detail: 'Exercises like the ones you missed in the level check', n: 1 });

  const done = d.state === 'done';
  const due = progress?.homework_due_at;
  const startError = start.error ? (start.error instanceof ApiError && start.error.code === 'no_extra_practice' ? 'There are no more exercises like these right now. Go back to the steps, then try the level check again.' : describeError(start.error)) : null;

  return (
    <Section icon={NotebookPen} eyebrow="Practice" title="Practise what you learnt">
      {done ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 12, backgroundColor: colors.goodTint, paddingHorizontal: 14, paddingVertical: 12 }}>
          <Icon as={CheckCircle2} size={20} color={colors.good} />
          <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              Lesson done.
            </Text>{' '}
            You passed the level check and finished the homework. The extra parts are still here to practise.
          </Text>
        </View>
      ) : taughtOutside ? (
        <View style={{ borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 12 }}>
          <Text variant="subhead" style={{ color: colors.ink }}>
            <Text variant="subhead" weight="bold" style={{ color: colors.ink }}>
              Taught before the app.
            </Text>{' '}
            Your group did this lesson before it was in the app, so nothing is owed here. Practise it if you want to.
          </Text>
        </View>
      ) : (
        progress && (
          <View style={{ borderRadius: 12, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 12, gap: 10 }}>
            <Text variant="subhead" style={{ color: colors.ink }}>
              The lesson is done when you pass the level check ({pass}%) and finish the homework.
            </Text>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  Level check
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                  {lc?.passed ? 'Passed' : lc?.best != null ? `Best ${lc.best}%` : 'Not taken'}
                </Text>
              </View>
              <ProgressBar value={(lc?.best ?? 0) / 100} fill={lc?.passed ? 'fillGood' : 'fillWatch'} />
            </View>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  Homework
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                  {core?.final ?? 0} of {core?.total ?? p.homework_core.length} done
                </Text>
              </View>
              <ProgressBar value={core?.total ? core.final / core.total : 0} fill={core && core.total && core.final >= core.total ? 'fillGood' : 'primary'} />
            </View>
          </View>
        )
      )}
      {rows.map((r) => {
        const st = status(r.kind);
        const isLevel = r.kind === 'level_check';
        const pending = start.isPending && startedKind === r.kind;
        const pill: { tone: ChipTone; text: string } = isLevel
          ? lc?.passed
            ? { tone: 'good', text: `Passed, best ${lc.best}%` }
            : st?.status === 'in_progress'
              ? { tone: 'primary', text: 'Started' }
              : lc?.best != null
                ? { tone: 'watch', text: `Best ${lc.best}%, not passed yet` }
                : { tone: 'neutral', text: 'Not started' }
          : !st || st.status === 'new'
            ? { tone: 'neutral', text: 'Not started' }
            : st.status === 'in_progress'
              ? { tone: 'primary', text: `${st.final} of ${st.total} done` }
              : { tone: 'good', text: st.correct != null ? `Done, ${st.correct} of ${st.total} right` : 'Done' };
        const overdue = r.kind === 'homework_core' && !!due && Date.parse(due) < now && !(core && core.final >= core.total);
        return (
          <View key={r.kind} style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: pill.tone === 'good' ? colors.goodTint : colors.surface2 }}>
                <Icon as={r.icon} size={18} color={pill.tone === 'good' ? colors.good : colors.ink2} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="headline" style={{ color: colors.ink }}>
                  {r.title}
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {r.detail}
                </Text>
                {r.kind === 'homework_core' && due && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon as={CalendarClock} size={13} color={overdue ? colors.bad : colors.ink2} />
                    <Text variant="footnote" weight={overdue ? 'bold' : undefined} style={{ color: overdue ? colors.bad : colors.ink2 }}>
                      Due {dueLong(due)}
                      {overdue ? ', late' : ''}
                    </Text>
                  </View>
                )}
                {isLevel && lc && lc.tries > 0 && (
                  <Text variant="footnote" style={{ color: colors.ink3 }}>
                    {lc.tries === 1 ? '1 try' : `${lc.tries} tries`}
                  </Text>
                )}
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
              <Chip tone={pill.tone} label={pill.text} />
              {st?.status === 'done' && st.attempt_id && <Button label={isLevel ? 'See the result' : 'See answers'} variant="plain" onPress={() => openAttempt(st.attempt_id!)} />}
              {st?.status === 'in_progress' && st.attempt_id ? (
                <Button label="Continue" onPress={() => openAttempt(st.attempt_id!)} />
              ) : (
                <Button label={st?.status === 'done' ? (isLevel ? 'Try again' : 'Again') : 'Start'} icon={st?.status === 'done' ? RotateCcw : undefined} variant={st?.status === 'done' ? 'secondary' : 'primary'} onPress={() => begin(r.kind)} loading={pending} disabled={start.isPending && !pending} />
              )}
            </View>
            {startError && startedKind === r.kind && (
              <View accessibilityRole="alert" style={{ borderRadius: 10, backgroundColor: colors.watchTint, paddingHorizontal: 12, paddingVertical: 8 }}>
                <Text variant="footnote" style={{ color: colors.ink }}>
                  {startError}
                </Text>
              </View>
            )}
          </View>
        );
      })}
      <Text variant="footnote" style={{ color: colors.ink3 }}>
        Warm-up, class work and homework are checked one by one: two tries for each exercise. The level check is marked when you hand it in; a wrong answer takes you back to its step.
      </Text>
    </Section>
  );
}
