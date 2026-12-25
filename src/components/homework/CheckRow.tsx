import { router } from 'expo-router';
import { ChevronRight, CloudUpload, DoorOpen, NotebookPen, Users } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors, type Hue } from '@/design/colors';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { isNotThere, useCheckState, useHomeworkDay, useResumeChecks } from '@/lib/api/homework';
import { useNow } from '@/lib/clock';
import { parseClassName } from '@/lib/groups';
import { canMark, marksOf, tellOf, type HomeworkCheckSummary } from '@/lib/homework/marks';
import { schoolClock } from '@/lib/schedule';

import { checkStatus, checkTitle, plural, roomOf, teachersOf } from './words';

/** One of today's checks: when, which group and whose, how far it is; opens it. */
export function CheckRow({ c }: { c: HomeworkCheckSummary }) {
  const colors = useColors();
  const now = useNow();
  const { check, ops } = useCheckState(c.id);
  // Marks on their way count here too, and once the check was opened, the absent don't.
  const local = check && ops.length > 0 ? marksOf(check, ops) : null;
  const marked = local?.marked ?? c.marked;
  const notDone = local?.notDone ?? c.not_done;
  const asked = check ? tellOf(check, local ?? marksOf(check, []), now).asked : undefined;
  const status = checkStatus(c, canMark(c, now), marked, notDone, asked);
  const title = checkTitle(c);
  const teachers = teachersOf(c);
  const room = roomOf(c);
  const { subject } = parseClassName(c.group.name);
  const hue: Hue | undefined = subject === 'Math' ? 'math' : subject === 'English' ? 'english' : undefined;
  const starts = schoolClock(Date.parse(c.starts_at));
  return (
    <Card tint={hue} padding={14} onPress={() => router.push({ pathname: '/homework-checks/[id]', params: { id: c.id } })} accessibilityLabel={`Homework check, ${starts}, ${title}${teachers ? `, ${teachers}` : ''}${room ? `, room ${room}` : ''}, ${plural(c.students, 'student')}. ${status.text}${ops.length > 0 ? `. ${plural(ops.length, 'mark')} not sent yet` : ''}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <Text style={{ width: 48, fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.ink, fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
          {starts}
        </Text>
        <View style={{ flex: 1, gap: 6 }}>
          <View>
            <Text variant="title3" style={{ color: colors.ink }}>
              {title}
            </Text>
            {!!teachers && (
              <Text variant="subhead" numberOfLines={1} style={{ color: colors.ink2 }}>
                {teachers}
              </Text>
            )}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon as={Users} size={15} color={colors.ink3} />
              <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                {c.students}
              </Text>
            </View>
            {room && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon as={DoorOpen} size={15} color={colors.ink3} />
                <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                  {room}
                </Text>
              </View>
            )}
            <Chip label={status.text} tone={status.tone} />
            {ops.length > 0 && <Chip icon={CloudUpload} label={`${ops.length} to send`} tone="watch" />}
          </View>
        </View>
        <View style={{ paddingTop: 3 }}>
          <Icon as={ChevronRight} size={18} color={colors.ink3} />
        </View>
      </View>
    </Card>
  );
}

/**
 * The support teacher's checks on Today, above their own lessons: the first
 * minutes of a lesson leave no time to look for them. Nothing without checks,
 * and nothing with an API that has none. `always`: for whom they are the
 * day's work, so it also says that there are none, or that they didn't load.
 */
export function ChecksToday({ always = false }: { always?: boolean }) {
  const colors = useColors();
  const day = useHomeworkDay();
  const checks = day.data?.checks ?? [];
  useResumeChecks(true);
  if (checks.length === 0 && (!always || isNotThere(day.error))) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon as={NotebookPen} size={17} color={colors.accent} />
        <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
          Homework checks
        </Text>
      </View>
      {checks.map((c) => (
        <CheckRow key={c.id} c={c} />
      ))}
      {checks.length > 0 ? null : day.isPending ? (
        <Skeleton height={104} radius={16} />
      ) : day.data ? (
        <Card padding={14}>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            No checks today. When a teacher you support has a lesson, its check shows up here.
          </Text>
        </Card>
      ) : (
        <ErrorState title="Couldn’t load the checks" message={describeError(day.error)} onRetry={() => void day.refetch()} retrying={day.isFetching} />
      )}
    </View>
  );
}
