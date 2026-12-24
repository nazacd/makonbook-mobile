import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CalendarClock, Check, ChevronRight, Clock, History, Lock, MapPin, PlayCircle, Repeat2, Users } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { checkpointDetail, lockWord, NOT_STARTED, showLock, STOP_NOT_STARTED, TestRow, testDetail, testsAfter, unitState } from '@/components/foundation/route';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { CountryFlag, Medallion } from '@/components/roadmap/Medallion';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { extraStopsOf, isAbsent, lessonsById, plainText, useFoundationMap, type ExtraStopEntry, type FoundationLessonEntry } from '@/lib/api/foundation';
import { dueLong } from '@/lib/assignments/format';

// A stop of the Foundation course (the web's FoundationStop), laid out like a
// roadmap's stop (roadmap/[id]/unit/[unitId]): its university, its lessons
// (done, open or locked, with the level check and the homework), each
// followed by the group's extra stops after it (spec 42.5), then its
// checkpoint and, after a month's last stop, the month test. Teachers see
// every lesson open and no progress; on the phone a lesson opens for them
// as for a student would (the teacher's view is the web's).

export default function FoundationStopScreen() {
  const colors = useColors();
  const { unitId } = useLocalSearchParams<{ unitId: string }>();
  const map = useFoundationMap();
  const c = map.data;
  const unit = c?.units.find((u) => u.id === unitId);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}>
      <Stack.Screen options={{ title: c?.course.title ?? 'Foundation Math' }} />
      {!c ? (
        map.isError ? (
          isAbsent(map.error) ? (
            <Notice tone="info" message="This course isn’t open yet. It will appear here when it is." />
          ) : (
            <ErrorState title="Couldn’t open this stop" message={describeError(map.error)} onRetry={() => map.refetch()} retrying={map.isFetching} />
          )
        ) : (
          <Skeleton height={320} radius={20} />
        )
      ) : !unit ? (
        <Notice tone="error" message="This stop isn’t on the course." />
      ) : (
        <Stop c={c} unitId={unit.id} />
      )}
    </ScrollView>
  );
}

function Stop({ c, unitId }: { c: NonNullable<ReturnType<typeof useFoundationMap>['data']>; unitId: string }) {
  const colors = useColors();
  const unit = c.units.find((u) => u.id === unitId)!;
  const teacher = c.done_lessons == null;
  const countryIndex = Math.max(0, c.countries.findIndex((k) => k.units.includes(unit.id)));
  const country = c.countries[countryIndex];
  const done = unit.lessons.filter((l) => l.state === 'done').length;
  const state = unitState(unit);
  const lastLesson = unit.lessons[unit.lessons.length - 1];
  const lessons = lessonsById(c);
  return (
    <>
      {/* The stop's own night, as on the map. */}
      <View style={{ borderRadius: 20, backgroundColor: '#0d1b33', padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Medallion name={unit.stop.university} size={60} state={state} country={countryIndex} logo={unit.stop.logo_url} />
          <View style={{ flex: 1 }}>
            <Text variant="micro" style={{ color: '#f6c343' }}>
              Stop {unit.number}, month {unit.month}
            </Text>
            <Text variant="title2" accessibilityRole="header" style={{ color: '#ffffff' }}>
              {plainText(unit.title)}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Icon as={MapPin} size={14} color="rgba(255,255,255,0.75)" />
          <Text variant="footnote" style={{ color: 'rgba(255,255,255,0.75)', flexShrink: 1 }}>
            {unit.stop.university}, {unit.stop.city}
          </Text>
          {country && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CountryFlag code={country.code} size={16} />
              <Text variant="footnote" style={{ color: 'rgba(255,255,255,0.75)' }}>
                {country.name}
              </Text>
            </View>
          )}
        </View>
        {unit.summary ? (
          <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.85)' }}>
            {plainText(unit.summary)}
          </Text>
        ) : null}
      </View>

      {!teacher && (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="micro" style={{ color: colors.ink2 }}>
              Progress
            </Text>
            <Text variant="headline" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
              {Math.round((100 * done) / Math.max(1, unit.lessons.length))}%
            </Text>
          </View>
          <View style={{ marginTop: 8 }}>
            <ProgressBar value={done / Math.max(1, unit.lessons.length)} fill="teal" />
          </View>
          <Text variant="footnote" style={{ color: colors.ink2, marginTop: 8 }}>
            {done} of {unit.lessons.length} lessons completed
          </Text>
        </Card>
      )}

      {unit.lessons.map((l) => (
        <View key={l.id} style={{ gap: 8 }}>
          <LessonCard lesson={l} teacher={teacher} classHere={c.group_lesson === l.number && !extraStopsOf(l).some((x) => x.group_state === 'learning')} />
          {extraStopsOf(l).map((x) => (
            <ExtraStopCard key={x.id} stop={x} />
          ))}
        </View>
      ))}
      <TestRow kind="checkpoint" place={unit.id} title="Stop checkpoint" detail={checkpointDetail(unit)} progress={unit.checkpoint.progress} after={lastLesson?.number} />
      {testsAfter(c, unit).map((t) => (
        <TestRow key={t.id} kind="month_test" place={t.id} title={`Month ${t.month} test`} detail={testDetail(t)} progress={t.progress} after={lessons.get(t.after_lesson)?.number} />
      ))}
    </>
  );
}

function LessonCard({ lesson: l, teacher, classHere }: { lesson: FoundationLessonEntry; teacher: boolean; classHere: boolean }) {
  const colors = useColors();
  const locked = l.state === 'locked';
  const done = l.state === 'done';
  const p = l.progress;
  const started = !!p && (p.level_check.best != null || p.homework_core.final > 0);
  // Taught before the app (the group's lesson was set past it): open, nothing owed, counted as done.
  const outside = !teacher && !done && !!l.taught_outside;
  const state = teacher ? null : done ? 'Done' : outside ? 'Taught before the app' : locked ? lockWord(l.lock) : started ? 'In progress' : 'Open';
  const lockLine = l.lock === 'enrolled_only' ? 'For SATMAKON students' : l.lock === 'not_started' ? NOT_STARTED : 'Locked until the lesson before is done';
  const open = () => (locked ? showLock(l.lock) : router.push({ pathname: '/foundation/lessons/[lessonId]', params: { lessonId: l.id } }));
  const label = `Lesson ${l.number}: ${plainText(l.title)}. ${locked ? lockLine : outside ? 'Taught before the app: nothing owed' : (state ?? 'Open')}. ${l.minutes} minutes.${p ? ` Level check ${p.level_check.passed ? 'passed' : 'not passed'}. Homework ${p.homework_core.final} of ${p.homework_core.total}.` : ''}${classHere ? ' Your class is here.' : ''}`;
  return (
    <Card onPress={open} accessibilityLabel={label}>
      <View style={{ opacity: locked ? 0.65 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? colors.fillGood : locked ? colors.lineStrong : colors.primary }}>
            <Icon as={done ? Check : locked ? Lock : PlayCircle} size={14} color={locked ? colors.ink2 : '#ffffff'} strokeWidth={done ? 3 : 2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="micro" style={{ color: colors.ink3 }}>
              Lesson {l.number}
            </Text>
            <Text variant="headline" style={{ color: locked ? colors.ink2 : colors.ink }}>
              {plainText(l.title)}
            </Text>
          </View>
        </View>
        {(state || classHere) && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, marginLeft: 40 }}>
            {classHere && <Chip icon={Users} tone="info" label="Your class" />}
            {state && <Chip label={state} tone={done ? 'good' : outside ? 'neutral' : locked ? 'neutral' : 'primary'} icon={outside ? History : undefined} />}
          </View>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon as={Clock} size={13} color={colors.ink2} />
            <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
              {l.minutes} min
            </Text>
          </View>
          {p && (
            <>
              <Dots label="Level check" done={p.level_check.passed ? 1 : 0} total={1} extra={p.level_check.best != null ? `best ${p.level_check.best}%` : undefined} />
              <Text variant="caption" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                Homework {p.homework_core.final}/{p.homework_core.total}
              </Text>
            </>
          )}
          {!locked && (
            <View style={{ marginLeft: 'auto' }}>
              <Icon as={ChevronRight} size={18} color={colors.ink3} />
            </View>
          )}
        </View>
        {p?.homework_due_at && !done && !locked && !outside && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 }}>
            <Icon as={CalendarClock} size={13} color={colors.ink2} />
            <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
              Homework due {dueLong(p.homework_due_at)}
            </Text>
          </View>
        )}
      </View>
    </Card>
  );
}

/** An extra stop after its lesson: smaller, indented, in the revision colour; it opens its page (or says why not). */
function ExtraStopCard({ stop: x }: { stop: ExtraStopEntry }) {
  const colors = useColors();
  const locked = x.state === 'locked';
  const done = x.state === 'done';
  const here = x.group_state === 'learning';
  const state = done ? 'Done' : locked ? lockWord(x.lock) : 'Open';
  const lc = x.progress?.level_check;
  const open = () => (locked ? showLock(x.lock, true) : router.push({ pathname: '/foundation/extra-stops/[stopId]', params: { stopId: x.id } }));
  return (
    <View style={{ marginLeft: 20 }}>
      <Card onPress={open} padding={12} accessibilityLabel={`${x.title}. ${locked && x.lock === 'not_started' ? STOP_NOT_STARTED : state}.${lc?.best != null ? ` New level check best ${lc.best}%.` : ''}${here ? ' Your class is here.' : ''}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: locked ? 0.65 : 1 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? colors.fillGood : locked ? colors.lineStrong : colors.watchTint }}>
            <Icon as={done ? Check : locked ? Lock : Repeat2} size={14} color={done ? '#ffffff' : locked ? colors.ink2 : colors.watch} strokeWidth={done ? 3 : 2} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="micro" style={{ color: colors.ink3 }}>
              Extra stop
            </Text>
            <Text variant="subhead" weight="bold" style={{ color: locked ? colors.ink2 : colors.ink }}>
              {x.title}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {here && <Chip icon={Users} tone="info" label="Your class" />}
              <Chip label={state} tone={done ? 'good' : locked ? 'neutral' : 'watch'} />
              {lc?.best != null && !done && <Chip label={`Best ${lc.best}%`} tone="neutral" />}
            </View>
          </View>
          {!locked && <Icon as={ChevronRight} size={18} color={colors.ink3} />}
        </View>
      </Card>
    </View>
  );
}

function Dots({ label, done, total, extra }: { label: string; done: number; total: number; extra?: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text variant="caption" style={{ color: colors.ink3 }}>
        {label}
      </Text>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i < done ? colors.fillGood : 'transparent', borderWidth: i < done ? 0 : 1, borderColor: colors.lineStrong }} />
      ))}
      {extra && (
        <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
          {extra}
        </Text>
      )}
    </View>
  );
}
