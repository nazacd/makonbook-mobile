import { router, type Href } from 'expo-router';
import {
  ArrowRight,
  ChevronRight,
  BookOpenCheck,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Compass,
  Flame,
  GraduationCap,
  Layers,
  LineChart,
  Pencil,
  PlayCircle,
  Signpost,
  SpellCheck,
  Target,
  XCircle,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useId, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Polyline, Rect, Stop } from 'react-native-svg';

import { assignedHref, examHref } from '@/components/assignments/AssignmentCard';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ProgressBar, ProgressRing } from '@/components/Progress';
import { Skeleton } from '@/components/States';
import { CountryFlag } from '@/components/roadmap/Medallion';
import { Tappable } from '@/components/Tappable';
import { UniBadge } from '@/components/universities/parts';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { fonts } from '@/design/typography';
import { isDue, KIND, type StudentAssignment } from '@/lib/api/assignments';
import { xp, type Gamification } from '@/lib/api/gamification';
import type { Goals } from '@/lib/api/learning';
import type { RoadmapSummary } from '@/lib/api/roadmaps';
import type { Profile } from '@/lib/api/types';
import { satRange } from '@/lib/api/universities';
import { dueRelative, dueShort } from '@/lib/assignments/format';
import { parseClassName, roomNumber } from '@/lib/groups';
import { drillHref, topSkill, type Answered } from '@/lib/practice/mistakes';
import { testName } from '@/lib/practice/run';
import { addDays, describeDay, nextClass, schoolDate } from '@/lib/schedule';
import type { useVocabToday } from '@/lib/vocab/today';

// Home's cards (the web's dashboard widgets), each tinted by its own colour:
// today's plan, the next class, the SAT goal, the week, work due, what is
// half-finished, vocabulary and mock scores.

/** A figure set large: extra-bold, tabular. */
function Figure({ children, size = 28, color }: { children: ReactNode; size?: number; color?: string }) {
  const colors = useColors();
  return (
    <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: size, lineHeight: Math.round(size * 1.18), letterSpacing: -0.03 * size, color: color ?? colors.ink, fontVariant: ['tabular-nums'] }}>
      {children}
    </Text>
  );
}

/** A row inside a card that opens something: an icon, two lines, an arrow. */
function InsetRow({ icon, hue, title, detail, detailColor, onPress }: { icon: LucideIcon; hue: string; title: string; detail: string; detailColor?: string; onPress?: () => void }) {
  const colors = useColors();
  const body = (
    <>
      <Icon as={icon} size={18} color={hue} />
      <View style={{ flex: 1 }}>
        <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: detailColor ?? colors.ink2 }}>
          {detail}
        </Text>
      </View>
      {onPress && <Icon as={ArrowRight} size={16} color={colors.ink2} />}
    </>
  );
  const surface = { minHeight: 56, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface2 };
  if (!onPress) return <View style={[surface, { borderRadius: 12 }]}>{body}</View>;
  return (
    <Tappable onPress={onPress} radius={12} surfaceStyle={surface} accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`}>
      {body}
    </Tappable>
  );
}

// --- Today's plan ---

export type Plan = { title: string; topic: string; chips: [LucideIcon, string][]; why: string; to: Href; cta: string };

/** Where a piece of assigned work is done: its kind's list, or the exam's mock test. */
export const workHref = (a: StudentAssignment): Href => (a.kind === 'exam' ? examHref(a) : assignedHref(a.kind));

/**
 * One suggestion, with why: work due within two days first, then mistakes,
 * then words due, then the test half-done, then a test not yet tried.
 */
export function choosePlan({ due, now, repair, wordsDue, run, nextTest }: { due?: StudentAssignment; now: number; repair: Answered[]; wordsDue: number; run?: { code: string; title: string }; nextTest?: { code: string; title: string } }): Plan {
  const top = topSkill(repair);
  if (due) {
    const late = Date.parse(due.due_at) < now;
    return {
      title: due.mine.status === 'in_progress' ? `Finish ${testName(due.title)}` : testName(due.title),
      topic: `${KIND[due.kind].label} · ${due.lesson?.title ?? parseClassName(due.group_name).title}`,
      chips: [
        [CalendarClock, late ? `was due ${dueRelative(due.due_at, now)}` : `due ${dueRelative(due.due_at, now)}`],
        [ClipboardList, `${due.questions} questions`],
      ],
      why: late ? 'The deadline has passed, but your teacher still takes it, marked late. Better late than blank.' : 'Your teacher set it, and the deadline is close. Get it done and the rest of the day is yours.',
      to: workHref(due),
      cta: due.mine.status === 'in_progress' ? 'Continue' : 'Open',
    };
  }
  if (!due && top) {
    const n = Math.min(20, top.n);
    return {
      title: n === 1 ? 'One mistake to clear' : `Clear ${n} mistakes`,
      topic: top.a.skill,
      chips: [
        [Clock, `about ${Math.max(2, Math.round(n * 1.5))} min`],
        [Zap, `${top.n} to fix`],
      ],
      why: `You missed ${top.n === 1 ? 'this one' : 'these'} in ${testName(top.a.title)}. Fix them now and they won’t catch you on test day.`,
      to: drillHref({ subject: top.a.subject, domain: top.a.domain, skill: top.a.skill }),
      cta: 'Start practising',
    };
  }
  if (wordsDue > 0) {
    return { title: `Review ${wordsDue} ${wordsDue === 1 ? 'word' : 'words'}`, topic: 'Vocabulary', chips: [[Clock, `about ${Math.max(2, Math.round(wordsDue / 4))} min`]], why: 'They’re due today: a quick look now keeps them from slipping away.', to: '/vocab/study', cta: 'Study now' };
  }
  if (run) {
    return { title: `Finish ${testName(run.title)}`, topic: 'Mock test', chips: [[PlayCircle, 'in progress']], why: 'Your answers are saved. Pick up where you stopped.', to: { pathname: '/practice/test/[code]', params: { code: run.code } }, cta: 'Continue' };
  }
  if (nextTest) {
    return { title: `Take ${testName(nextTest.title)}`, topic: 'Mock test', chips: [[Clock, 'one section or the full test']], why: 'A fresh test shows what to work on next.', to: { pathname: '/practice/test/[code]', params: { code: nextTest.code } }, cta: 'Start' };
  }
  return { title: 'All caught up', topic: 'Nice work', chips: [], why: 'Nothing waiting right now. Words and tests will show up here when they’re due.', to: '/words', cta: 'Open Words' };
}

export function TodaysPlan({ plan, loading }: { plan: Plan; loading: boolean }) {
  const colors = useColors();
  return (
    <Card tint="primary">
      <CardLabel icon={Compass} label="Today’s plan" hue="primary" />
      {loading ? (
        <View style={{ gap: 12, marginTop: 14 }}>
          <Skeleton width="70%" height={28} />
          <Skeleton width="40%" />
          <Skeleton width={160} height={48} radius={14} />
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>
          <Text variant="title" style={{ color: colors.ink }}>
            {plan.title}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2, marginTop: 2 }}>
            {plan.topic}
          </Text>
          {plan.chips.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {plan.chips.map(([icon, text]) => (
                <Chip key={text} icon={icon} label={text} />
              ))}
            </View>
          )}
          <Text variant="footnote" style={{ color: colors.ink2, marginTop: 12 }}>
            <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
              Why:{' '}
            </Text>
            {plan.why}
          </Text>
          <Button label={plan.cta} onPress={() => router.push(plan.to)} style={{ alignSelf: 'flex-start', marginTop: 16 }} />
        </View>
      )}
    </Card>
  );
}

// --- Next class ---

export function NextClassCard({ profile, now, rate }: { profile: Profile; now: number; /** Lessons attended out of lessons recorded, across the groups; null before the first lesson. */ rate: number | null }) {
  const colors = useColors();
  const next = nextClass(profile.groups, now);
  const happening = !!next && next.start <= now;
  const name = next ? parseClassName(next.group.name, next.group.discipline) : null;
  const where = next ? [next.slot.classroom && `Room ${roomNumber(next.slot.classroom)}`, `${next.slot.begin_time}–${next.slot.end_time}`].filter(Boolean).join(' · ') : '';
  const has = profile.groups.length > 0;
  return (
    <Card
      tint="orange"
      onPress={has ? () => router.push('/classes') : undefined}
      accessibilityLabel={next ? `Next class: ${happening ? `now, until ${next.slot.end_time}` : `${describeDay(next.start, now)} at ${next.slot.begin_time}`}. ${name?.title}. ${where}. Opens your classes` : 'Your classes'}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardLabel icon={CalendarClock} label={happening ? 'Happening now' : 'Next class'} hue="orange" />
        {has && <Icon as={ArrowRight} size={16} color={colors.ink3} />}
      </View>
      {next ? (
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <Figure>{happening ? 'Now' : next.slot.begin_time}</Figure>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {happening ? `until ${next.slot.end_time}` : describeDay(next.start, now)}
            </Text>
          </View>
          <Text variant="headline" numberOfLines={1} style={{ color: colors.ink, marginTop: 10 }}>
            {[name?.title, name?.teacher].filter(Boolean).join(' · ')}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {where}
          </Text>
        </View>
      ) : (
        <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12 }}>
          {has ? 'No class in the next week.' : 'Classes show up here once you’re in a SATMAKON group.'}
        </Text>
      )}
      {rate != null && (
        <View style={{ marginTop: 16, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption" style={{ color: colors.ink2 }}>
              Attendance
            </Text>
            <Text variant="caption" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
              {Math.round(rate * 100)}%
            </Text>
          </View>
          <ProgressBar value={rate} fill={rate >= 0.9 ? 'fillGood' : rate >= 0.7 ? 'fillWatch' : 'fillBad'} accessibilityLabel="Attendance" />
        </View>
      )}
    </Card>
  );
}

// --- Your SAT ---

function daysUntil(date: string, now: number): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${schoolDate(now)}T00:00:00Z`)) / 86_400_000);
}

// The one solid card: the goal, the countdown, and how far the last mock was
// (the web's YourSat, piece for piece). The same purple in both themes, so
// its text is always white. The pencil edits the goal; what is missing
// (a target, the exam date) is a button of its own; the dream university's
// crest and row lead to the universities, where the dream is chosen (the
// web's /dream; the phone has no picker of its own).
export function YourSat({ goals, latest, now, onEdit }: { goals?: Goals; latest: number | null; now: number; onEdit: () => void }) {
  const id = useId();
  const days = goals?.exam_date ? daysUntil(goals.exam_date, now) : null;
  const target = goals?.target_total ?? null;
  const dream = goals?.university ?? null;
  const range = satRange(dream?.sat);
  const where = dream?.short_name ?? 'your dream';
  const white = '#ffffff';
  const soft = 'rgba(255,255,255,0.85)';
  const toDream = () => router.push('/universities');
  const line =
    latest != null && range
      ? latest >= range.p25
        ? `Your last mock, ${latest}, is in ${where}’s admitted range.`
        : `Last mock ${latest}, ${range.p25 - latest} points to ${where}’s range.`
      : latest == null
        ? target
          ? `Take your first mock to start the climb to ${target}.`
          : 'Set a score target →'
        : target
          ? latest >= target
            ? `Your last mock, ${latest}, is on target. Keep it there.`
            : `Last mock ${latest}, ${target - latest} points to go.`
          : `Your last mock: ${latest}.`;
  const pressed = (on: boolean) => ({ opacity: on ? 0.7 : 1 });
  return (
    <View style={{ borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#3e008e' }}>
      <Svg pointerEvents="none" width="100%" height="100%" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor="#5a12bf" />
            <Stop offset="0.52" stopColor="#3e008e" />
            <Stop offset="1" stopColor="#2a0063" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <View style={{ padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityRole="header">
            <View style={{ width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }}>
              <Icon as={Target} size={13} color={white} strokeWidth={2.2} />
            </View>
            <Text variant="micro" style={{ color: soft }}>
              Your SAT
            </Text>
          </View>
          <Pressable onPress={onEdit} hitSlop={6} accessibilityRole="button" accessibilityLabel="Edit your SAT goal" style={({ pressed: on }) => ({ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' })}>
            <Icon as={Pencil} size={14} color={white} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          {dream ? (
            <Pressable onPress={toDream} accessibilityRole="button" accessibilityLabel={`Your dream university: ${dream.name}. Change it`} style={({ pressed: on }) => pressed(on)}>
              <UniBadge id={dream.id} name={dream.name} logo={dream.logo_url} size={58} />
            </Pressable>
          ) : (
            <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: white }}>
              <Icon as={GraduationCap} size={28} color="#3e008e" />
            </View>
          )}
          <View style={{ flex: 1, alignItems: 'flex-start' }}>
            <Text variant="micro" style={{ color: 'rgba(255,255,255,0.75)' }}>
              Aiming at
            </Text>
            {target ? (
              <Figure size={32} color={white}>
                {target}
              </Figure>
            ) : (
              <Pressable onPress={onEdit} hitSlop={8} accessibilityRole="button" accessibilityLabel="No score target yet. Set one" style={({ pressed: on }) => pressed(on)}>
                <Text weight="bold" style={{ fontSize: 17, lineHeight: 23, color: white }}>
                  Not chosen yet — set one →
                </Text>
              </Pressable>
            )}
            {days != null && days >= 0 ? (
              <Text variant="subhead" weight="semiBold" style={{ marginTop: 2, color: 'rgba(255,255,255,0.9)' }}>
                <Figure size={18} color="rgba(255,255,255,0.9)">
                  {days}
                </Figure>{' '}
                {days === 1 ? 'day' : 'days'} to go
              </Text>
            ) : (
              <Pressable onPress={onEdit} hitSlop={8} accessibilityRole="button" accessibilityLabel="Set your exam date" style={({ pressed: on }) => ({ marginTop: 6, height: 28, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 12, backgroundColor: on ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.25)' })}>
                <Text weight="bold" style={{ fontSize: 12, lineHeight: 16, color: white }}>
                  + Set exam date
                </Text>
              </Pressable>
            )}
          </View>
        </View>
        <Pressable
          onPress={toDream}
          accessibilityRole="button"
          accessibilityLabel={dream ? `Dream university: ${dream.name}. Change` : 'Choose your dream university'}
          style={({ pressed: on }) => ({ marginTop: 12, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: on ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.2)' })}>
          {dream ? (
            <>
              <CountryFlag code={dream.country} size={20} />
              <Text variant="footnote" weight="semiBold" numberOfLines={1} style={{ flex: 1, color: white }}>
                {dream.name}
              </Text>
              <Text weight="bold" style={{ fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.7)' }}>
                Change
              </Text>
            </>
          ) : (
            <>
              <Text variant="footnote" weight="semiBold" style={{ flex: 1, color: white }}>
                Choose your dream university
              </Text>
              <Icon as={ChevronRight} size={15} color={white} />
            </>
          )}
        </Pressable>
        <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)' }}>
          {line === 'Set a score target →' ? (
            <Pressable onPress={onEdit} hitSlop={8} accessibilityRole="button" accessibilityLabel="Set a score target" style={({ pressed: on }) => [{ alignSelf: 'flex-start' }, pressed(on)]}>
              <Text variant="footnote" style={{ color: soft }}>
                {line}
              </Text>
            </Pressable>
          ) : (
            <Text variant="footnote" style={{ color: soft }}>
              {line}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

// --- This week ---

// The streak, the level and the XP, from the server (spec 27), and the last
// 14 days as a strip: a filled square for each day something was done.
export function ThisWeek({ g, loading, today }: { g?: Gamification; loading: boolean; today: string }) {
  const colors = useColors();
  const days = g?.streak.days ?? [];
  const week = days.slice(-7).filter((d) => d.active).length;
  return (
    <Card tint="amber">
      <CardLabel icon={Flame} label="This week" hue="amber" />
      {!g ? (
        loading ? (
          <View style={{ gap: 10, marginTop: 14 }}>
            <Skeleton width="50%" height={28} />
            <Skeleton height={44} radius={12} />
          </View>
        ) : (
          <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12 }}>
            Your streak and level show here once you’re online.
          </Text>
        )
      ) : (
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Icon as={Flame} size={20} color={colors.fillWatch} fill={withAlpha(colors.fillWatch, 0.25)} />
            <Figure>{g.streak.current}</Figure>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              day streak
            </Text>
            {g.streak.at_risk && <Chip tone="watch" label="nothing yet today" />}
          </View>
          <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
            {week} of the last 7 days active
          </Text>

          <Tappable
            onPress={() => router.push('/progress')}
            radius={12}
            style={{ marginTop: 12 }}
            surfaceStyle={{ backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10, gap: 6 }}
            accessibilityRole="button"
            accessibilityLabel={`Level ${g.level}, ${g.level_title}. ${xp(g.xp_total)} XP. Opens your progress`}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
              <Text variant="subhead" numberOfLines={1} style={{ color: colors.ink2, flexShrink: 1 }}>
                <Text variant="title3" style={{ color: colors.ink }}>
                  Level {g.level}
                </Text>
                {'  '}
                {g.level_title}
              </Text>
              <Text variant="caption" style={{ color: colors.accent, fontVariant: ['tabular-nums'] }}>
                {xp(g.xp_total)} XP · see all
              </Text>
            </View>
            <ProgressBar value={(g.xp_total - g.level_floor) / Math.max(1, g.next_level_xp - g.level_floor)} accessibilityLabel={`Level ${g.level}`} />
            <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
              {xp(g.next_level_xp - g.xp_total)} XP to level {g.level + 1}
              {g.xp_today > 0 ? ` · +${xp(g.xp_today)} today` : ''}
            </Text>
          </Tappable>

          {days.length > 0 && (
            <View accessible accessibilityLabel={`The last ${days.length} days: ${days.filter((d) => d.active).length} active`} style={{ flexDirection: 'row', gap: 4, marginTop: 12 }}>
              {days.map((d) => (
                <View
                  key={d.day}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    borderRadius: 5,
                    backgroundColor: d.active ? colors.fillWatch : 'transparent',
                    borderWidth: d.active ? 0 : d.day === today ? 2 : 1,
                    borderColor: d.day === today ? colors.fillWatch : colors.line,
                  }}
                />
              ))}
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

// --- Due work ---

const DUE_ICON: Record<StudentAssignment['kind'], LucideIcon> = { homework: BookOpenCheck, level_check: ClipboardCheck, exam: CalendarClock };

// What the teachers set and isn't done, soonest deadline first; a row opens
// its kind's list (an exam, its mock test).
export function DueWork({ list, loading, now }: { list?: StudentAssignment[]; loading: boolean; now: number }) {
  const colors = useColors();
  const all = list ?? [];
  const due = all.filter(isDue).sort((a, b) => a.due_at.localeCompare(b.due_at));
  const done = all.filter((a) => a.mine.finished_at).length;
  return (
    <Card tint="green">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardLabel icon={CalendarClock} label="Due work" hue="green" />
        {all.length > 0 && (
          <Text variant="caption" style={{ color: colors.green, fontVariant: ['tabular-nums'] }}>
            {done}/{all.length} done
          </Text>
        )}
      </View>
      {loading ? (
        <View style={{ gap: 8, marginTop: 12 }}>
          <Skeleton height={56} radius={12} />
          <Skeleton height={56} radius={12} />
        </View>
      ) : due.length === 0 ? (
        <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12 }}>
          {all.length ? 'All done. Nothing due right now.' : 'Nothing set yet. Homework, level checks and exams from your teachers land here.'}
        </Text>
      ) : (
        <View style={{ gap: 8, marginTop: 12 }}>
          {due.slice(0, 4).map((a) => {
            const late = Date.parse(a.due_at) < now;
            return <InsetRow key={a.id} icon={DUE_ICON[a.kind]} hue={colors.green} title={testName(a.title)} detail={`${KIND[a.kind].label} · ${late ? 'overdue' : 'due'} ${dueShort(a.due_at, now)}`} detailColor={late ? colors.bad : undefined} onPress={() => router.push(workHref(a))} />;
          })}
          {due.length > 4 && <Button label={`All ${due.length} to do`} variant="plain" onPress={() => router.navigate('/learn')} />}
        </View>
      )}
    </Card>
  );
}

// --- Continue ---

export function Continue({ runs }: { runs: { code: string; title: string; stage: number }[] }) {
  const colors = useColors();
  return (
    <Card tint="pink">
      <CardLabel icon={PlayCircle} label="Continue" hue="pink" />
      {runs.length === 0 ? (
        <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12 }}>
          Nothing half-finished. Clean slate.
        </Text>
      ) : (
        <View style={{ gap: 8, marginTop: 12 }}>
          {runs.map((r) => (
            <InsetRow key={r.code} icon={Layers} hue={colors.pink} title={testName(r.title)} detail={`Module ${r.stage + 1} · saved`} onPress={() => router.push({ pathname: '/practice/test/[code]', params: { code: r.code } })} />
          ))}
        </View>
      )}
    </Card>
  );
}

// --- Vocabulary ---

export function VocabCard({ v, now }: { v: ReturnType<typeof useVocabToday>; now: number }) {
  const colors = useColors();
  // No deck on the phone yet, or no list turned on: an invitation, not a row of zeros.
  if (!v.hasDeck || v.lists === 0) {
    return (
      <Card tint="violet">
        <CardLabel icon={SpellCheck} label="Vocabulary" hue="violet" />
        <View style={{ marginTop: 12, gap: 12 }}>
          {v.ready || v.hasDeck ? (
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              Turn on a word list to start. A few minutes a day adds up.
            </Text>
          ) : (
            <Skeleton height={56} radius={12} />
          )}
          <Button label="Open Words" variant="secondary" onPress={() => router.navigate('/words')} style={{ alignSelf: 'flex-start' }} />
        </View>
      </Card>
    );
  }
  const part = v.total ? v.learned / v.total : 0;
  const today = schoolDate(now);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const reviewed = new Set(v.log.map((r) => schoolDate(Date.parse(r.reviewed_at))));
  return (
    <Card tint="violet">
      <CardLabel icon={SpellCheck} label="Vocabulary" hue="violet" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 }}>
        <ProgressRing value={part} size={60} fill="violet" accessibilityLabel={`${Math.round(part * 100)}% learned`}>
          <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 12, color: colors.ink }}>
            {Math.round(part * 100)}%
          </Text>
        </ProgressRing>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Figure size={26}>{v.toStudy}</Figure>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              to study today
            </Text>
          </View>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            {v.total} words in {v.lists} {v.lists === 1 ? 'list' : 'lists'} · {v.learned} learned
          </Text>
        </View>
      </View>
      {v.total > 0 && (
        <View aria-hidden style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.track, marginTop: 12 }}>
          <View style={{ width: `${(v.learned / v.total) * 100}%`, backgroundColor: colors.violet }} />
          <View style={{ width: `${(v.learning / v.total) * 100}%`, backgroundColor: withAlpha(colors.violet, 0.45) }} />
        </View>
      )}
      <View accessible accessibilityLabel={`Studied on ${days.filter((d) => reviewed.has(d)).length} of the last 7 days`} style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
        {days.map((d) => {
          const on = reviewed.has(d);
          const isToday = d === today;
          return (
            <View
              key={d}
              style={{
                flex: 1,
                height: 32,
                borderRadius: 8,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? (isToday ? colors.primary : colors.accentTint) : 'transparent',
                borderWidth: on ? 0 : isToday ? 2 : 1,
                borderColor: isToday ? colors.accent : colors.line,
              }}>
              <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 11, color: on ? (isToday ? colors.onPrimary : colors.accent) : isToday ? colors.accent : colors.ink3 }}>
                {'SMTWTFS'[new Date(`${d}T00:00:00Z`).getUTCDay()]}
              </Text>
            </View>
          );
        })}
      </View>
      {v.toStudy > 0 ? (
        <Button label="Review" onPress={() => router.push('/vocab/study')} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
      ) : (
        <Button label="Open Words" variant="secondary" onPress={() => router.navigate('/words')} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
      )}
    </Card>
  );
}

// --- Mock scores ---

export function Scores({ totals, goal }: { totals: { total: number; at: string; title: string }[]; goal: number | null }) {
  const colors = useColors();
  const last = totals.at(-1);
  const best = totals.reduce((m, t) => Math.max(m, t.total), 0);
  const w = 260;
  const h = 70;
  const lo = Math.min(400, ...totals.map((t) => t.total), goal ?? 1600) - 40;
  const hi = Math.max(...totals.map((t) => t.total), goal ?? 0, lo + 200) + 40;
  const x = (i: number) => (totals.length === 1 ? w / 2 : (i / (totals.length - 1)) * w);
  const y = (v: number) => h - ((v - lo) / (hi - lo)) * h;
  return (
    <Card tint="slate" onPress={() => router.navigate('/practice')} accessibilityLabel={last ? `Mock scores. Latest ${last.total}, best ${best}. Opens Practice` : 'Mock scores. Opens Practice'}>
      <CardLabel icon={LineChart} label="Mock scores" hue="slate" />
      {!last ? (
        <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12 }}>
          Finish a full mock test (both sections) to see your score climb here.
        </Text>
      ) : (
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', gap: 32 }}>
            <View style={{ flexShrink: 1 }}>
              <Figure>{last.total}</Figure>
              <Text variant="caption" numberOfLines={1} style={{ color: colors.ink2 }}>
                Latest · {testName(last.title)}
              </Text>
            </View>
            <View>
              <Figure>{best}</Figure>
              <Text variant="caption" style={{ color: colors.ink2 }}>
                Best
              </Text>
            </View>
          </View>
          <Svg width="100%" height={82} viewBox={`-6 -6 ${w + 12} ${h + 12}`} style={{ marginTop: 12 }}>
            {goal != null && <Line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={colors.teal} strokeDasharray="4 4" strokeWidth={1.5} opacity={0.7} />}
            {totals.length > 1 && <Polyline points={totals.map((t, i) => `${x(i)},${y(t.total)}`).join(' ')} fill="none" stroke={colors.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
            {totals.map((t, i) => (
              <Circle key={t.at} cx={x(i)} cy={y(t.total)} r={3.5} fill={colors.surface} stroke={colors.accent} strokeWidth={2} />
            ))}
          </Svg>
          {goal != null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <View style={{ width: 20, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.teal }} />
              <Text variant="caption" style={{ color: colors.ink2 }}>
                Your goal, {goal}
              </Text>
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

// --- Roadmap ---

// The current roadmap: how far along, where you are, and Continue.
export function RoadmapWidget({ list, loading }: { list?: RoadmapSummary[]; loading: boolean }) {
  const colors = useColors();
  const [k, setK] = useState(0);
  const all = list ?? [];
  const r = all[Math.min(k, all.length - 1)];
  const part = r && r.lessons_total ? r.lessons_done / r.lessons_total : 0;
  return (
    <Card tint="teal">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardLabel icon={Signpost} label="Roadmap" hue="teal" />
        {/* More than one journey: a dot each, to switch between them. */}
        {all.length > 1 && (
          <View style={{ flexDirection: 'row', gap: 2 }} accessibilityRole="tablist">
            {all.map((x, i) => (
              <Pressable key={x.id} onPress={() => setK(i)} hitSlop={8} accessibilityRole="tab" accessibilityState={{ selected: i === k }} accessibilityLabel={x.title} style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === k ? colors.teal : colors.lineStrong }} />
              </Pressable>
            ))}
          </View>
        )}
      </View>
      {!r ? (
        loading ? (
          <View style={{ marginTop: 12 }}>
            <Skeleton height={88} radius={12} />
          </View>
        ) : (
          <View style={{ marginTop: 12, gap: 10 }}>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              Build your study roadmap, one stop at a time.
            </Text>
            <Button label="Open Learn" variant="secondary" onPress={() => router.navigate('/learn')} style={{ alignSelf: 'flex-start' }} />
          </View>
        )
      ) : (
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ProgressRing value={part} size={56} fill="teal" accessibilityLabel={`${Math.round(part * 100)}% of the journey`}>
              <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 12, color: colors.ink }}>
                {Math.round(part * 100)}%
              </Text>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
                {r.title}
              </Text>
              <Text variant="caption" weight="medium" numberOfLines={1} style={{ color: colors.ink2 }}>
                {r.current ? `${r.current.unit_title} · ${r.current.university}` : r.lessons_done === r.lessons_total ? 'Journey complete' : 'Enrol to continue'}
              </Text>
            </View>
          </View>
          <Text variant="caption" weight="medium" style={{ color: colors.ink2, marginTop: 12, fontVariant: ['tabular-nums'] }}>
            {r.units_done} stops done · {r.units_total - r.units_done} to go · Lessons {r.lessons_done}/{r.lessons_total}
          </Text>
          <Button
            label={r.current ? 'Continue' : 'Open the map'}
            variant="tonal"
            onPress={() => (r.current ? router.push({ pathname: '/roadmap/[id]/lesson/[lessonId]', params: { id: r.id, lessonId: r.current.lesson_id } }) : router.push({ pathname: '/roadmap/[id]', params: { id: r.id } }))}
            style={{ alignSelf: 'flex-start', marginTop: 12 }}
          />
        </View>
      )}
    </Card>
  );
}

// --- Incorrect questions ---

// What the mock tests marked wrong and hasn't been repaired, with the weakest
// topics; it opens a drill on them.
export function Mistakes({ repair, attempts, fixed, loading }: { repair: Answered[]; attempts: number; fixed: number; loading: boolean }) {
  const colors = useColors();
  const bySkill = new Map<string, number>();
  for (const a of repair) bySkill.set(a.skill, (bySkill.get(a.skill) ?? 0) + 1);
  const weakest = [...bySkill.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  return (
    <Card tint="blue">
      <CardLabel icon={XCircle} label="Incorrect questions" hue="blue" />
      {loading ? (
        <View style={{ marginTop: 12 }}>
          <Skeleton width="50%" height={28} />
        </View>
      ) : attempts === 0 ? (
        <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12 }}>
          Questions you miss in mock tests collect here, ready to practise.
        </Text>
      ) : (
        <View style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Figure>{repair.length}</Figure>
            <Text variant="subhead" style={{ color: colors.ink2 }}>
              {repair.length === 1 ? 'question to fix' : 'questions to fix'}
            </Text>
          </View>
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            From {attempts} {attempts === 1 ? 'mock test' : 'mock tests'}
            {fixed > 0 ? ` · ${fixed} already fixed` : ''}. Practise them 20 at a time.
          </Text>
          {weakest.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {weakest.map(([skill, n], i) => (
                <Chip key={skill} label={`${skill} · ${n} wrong`} tone={i === 0 ? 'primary' : 'neutral'} />
              ))}
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            {repair.length > 0 && <Button label="Practise them" variant="tonal" onPress={() => router.push(drillHref())} />}
            <Button label="Training Hall" variant="plain" onPress={() => router.push('/training')} />
          </View>
        </View>
      )}
    </Card>
  );
}
