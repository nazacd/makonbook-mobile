import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { Check, ChevronRight, Clock, Lock, MapPin, PlayCircle } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/Progress';
import { CountryFlag, Medallion } from '@/components/roadmap/Medallion';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { describeError } from '@/lib/api/errors';
import { useRoadmap, type RoadmapLesson } from '@/lib/api/roadmaps';
import { useOldFoundation } from '@/lib/roadmap/courses';

// A stop on the journey (a unit): its university and the lessons there, in
// order, each with its level check and homework progress. The old Foundation
// roadmap's stops lead to the new course while it is on.
export default function RoadmapUnitScreen() {
  const colors = useColors();
  const { id, unitId } = useLocalSearchParams<{ id: string; unitId: string }>();
  const roadmap = useRoadmap(id);
  const r = roadmap.data;
  const unit = r?.units.find((u) => u.id === unitId);
  const countryIndex = r ? r.countries.findIndex((c) => c.units.includes(unitId)) : -1;
  const country = r?.countries[countryIndex];
  const done = unit ? unit.lessons.filter((l) => l.status === 'done').length : 0;
  const replaced = useOldFoundation(id);
  if (replaced) return <Redirect href="/foundation" />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}>
      <Stack.Screen options={{ title: r?.title ?? 'Roadmap' }} />
      {!r ? (
        roadmap.isError ? (
          <ErrorState title="Couldn’t open this stop" message={describeError(roadmap.error)} onRetry={() => roadmap.refetch()} retrying={roadmap.isFetching} />
        ) : (
          <Skeleton height={320} radius={20} />
        )
      ) : !unit ? (
        <Notice tone="error" message="This stop isn’t on your roadmap." />
      ) : (
        <>
          {/* The stop's own night, as on the map. */}
          <View style={{ borderRadius: 20, backgroundColor: '#0d1b33', padding: 18, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Medallion name={unit.stop.university} size={60} state={unit.status === 'done' ? 'done' : 'open'} country={Math.max(0, countryIndex)} logo={unit.stop.logo_url} />
              <View style={{ flex: 1 }}>
                <Text variant="micro" style={{ color: '#f6c343' }}>
                  {unit.domain}
                </Text>
                <Text variant="title2" accessibilityRole="header" style={{ color: '#ffffff' }}>
                  {unit.title}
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
            <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.85)' }}>
              {unit.summary}
            </Text>
          </View>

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

          {unit.lessons.map((l, i) => (
            <LessonCard key={l.id} roadmapId={r.id} lesson={l} n={i + 1} />
          ))}
        </>
      )}
    </ScrollView>
  );
}

function LessonCard({ roadmapId, lesson: l, n }: { roadmapId: string; lesson: RoadmapLesson; n: number }) {
  const colors = useColors();
  const locked = l.status === 'locked';
  const state = l.status === 'done' ? 'Done' : locked ? (l.lock === 'enrolled_only' ? 'For SATMAKON students' : 'Locked') : 'In progress';
  return (
    <Card
      onPress={locked ? undefined : () => router.push({ pathname: '/roadmap/[id]/lesson/[lessonId]', params: { id: roadmapId, lessonId: l.id } })}
      accessibilityLabel={`Lesson ${n}: ${l.title}. ${state}. ${l.minutes} minutes. Level check ${l.level_check.passed ? 'passed' : 'not passed'}. Homework ${l.homework.done} of ${l.homework.sets}`}>
      <View style={{ opacity: locked ? 0.65 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: l.status === 'done' ? colors.fillGood : locked ? colors.lineStrong : colors.primary }}>
            <Icon as={l.status === 'done' ? Check : locked ? Lock : PlayCircle} size={14} color={locked ? colors.ink2 : '#ffffff'} strokeWidth={l.status === 'done' ? 3 : 2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="micro" style={{ color: colors.ink3 }}>
              Lesson {n}
            </Text>
            <Text variant="headline" style={{ color: locked ? colors.ink2 : colors.ink }}>
              {l.title}
            </Text>
          </View>
          <View>
            <Chip label={state} tone={l.status === 'done' ? 'good' : locked ? 'neutral' : 'primary'} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon as={Clock} size={13} color={colors.ink2} />
            <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
              {l.minutes} min
            </Text>
          </View>
          <Dots label="Level check" done={l.level_check.passed ? 1 : 0} total={1} extra={l.level_check.best != null ? `best ${l.level_check.best}%` : undefined} />
          <Dots label="Homework" done={l.homework.done} total={l.homework.sets} />
          {!locked && (
            <View style={{ marginLeft: 'auto' }}>
              <Icon as={ChevronRight} size={18} color={colors.ink3} />
            </View>
          )}
        </View>
      </View>
    </Card>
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
