import { router } from 'expo-router';
import { ArrowRight, BookOpenCheck, Check, MapPin, Signpost, Target, Users, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import type { CourseSummary } from '@/lib/roadmap/courses';
import { parseClassName } from '@/lib/groups';

/** One of the student's journeys (a roadmap, or the Foundation course in the old Foundation roadmap's place): where they are on it and how far along. */
export function RoadmapCard({ c }: { c: CourseSummary }) {
  const colors = useColors();
  const pct = c.total ? Math.round((100 * c.done) / c.total) : 0;
  const where = c.current ? `Current stop: ${c.current.unit}` : c.done === c.total ? 'Journey complete' : 'Enrol to continue the journey';
  return (
    <Card tint="teal" onPress={() => router.push(c.to)} accessibilityLabel={`${c.title}. ${where}. ${c.done} of ${c.total} lessons. Opens the map`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
          <Icon as={Signpost} size={21} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
            {c.title}
          </Text>
          <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
            {c.group ? parseClassName(c.group).title : 'Your personal roadmap'}
          </Text>
        </View>
        <Icon as={ArrowRight} size={18} color={colors.ink3} />
      </View>
      {c.free != null && (
        <View style={{ marginTop: 12 }}>
          <Chip label={c.free} />
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
        <Icon as={c.current ? MapPin : Check} size={14} color={c.current ? colors.accent : colors.good} />
        <Text variant="footnote" numberOfLines={1} style={{ flex: 1, color: colors.ink2 }}>
          {where}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 6 }}>
        <Text variant="caption" weight="medium" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
          {c.done}/{c.total} lessons
        </Text>
        <Text variant="caption" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {pct}%
        </Text>
      </View>
      <ProgressBar value={pct / 100} fill="teal" />
    </Card>
  );
}

const GIVES: { icon: LucideIcon; text: string }[] = [
  { icon: Signpost, text: 'A study roadmap for Math and English at your level' },
  { icon: BookOpenCheck, text: 'Lessons with level checks and homework, one stop at a time' },
  { icon: Target, text: 'Your target score saved to your profile' },
  { icon: Users, text: 'The first country free; SATMAKON students get the whole journey' },
];

/** A free account before onboarding: what the roadmap gives, and the way in. */
export function UnlockRoadmap() {
  const colors = useColors();
  return (
    <Card tint="teal">
      <Text variant="title2" accessibilityRole="header" style={{ color: colors.title }}>
        Unlock your roadmap
      </Text>
      <Text variant="subhead" style={{ color: colors.ink2, marginTop: 4 }}>
        Answer a few questions about your SAT and we’ll build your journey, lesson by lesson. It takes about two minutes.
      </Text>
      <View style={{ gap: 10, marginTop: 14 }}>
        {GIVES.map((x) => (
          <View key={x.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
              <Icon as={x.icon} size={16} color={colors.accent} />
            </View>
            <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
              {x.text}
            </Text>
          </View>
        ))}
      </View>
      <Button label="Start" onPress={() => router.push('/onboarding')} style={{ marginTop: 16 }} />
    </Card>
  );
}
