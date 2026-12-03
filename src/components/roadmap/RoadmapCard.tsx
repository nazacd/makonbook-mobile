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
import type { RoadmapSummary } from '@/lib/api/roadmaps';
import { parseClassName } from '@/lib/groups';

/** One of the student's journeys: where they are on it and how far along. */
export function RoadmapCard({ r }: { r: RoadmapSummary }) {
  const colors = useColors();
  const pct = r.lessons_total ? Math.round((100 * r.lessons_done) / r.lessons_total) : 0;
  const where = r.current ? `Current stop: ${r.current.unit_title}` : r.lessons_done === r.lessons_total ? 'Journey complete' : 'Enrol to continue the journey';
  return (
    <Card tint="teal" onPress={() => router.push({ pathname: '/roadmap/[id]', params: { id: r.id } })} accessibilityLabel={`${r.title}. ${where}. ${r.lessons_done} of ${r.lessons_total} lessons. Opens the map`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
          <Icon as={Signpost} size={21} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
            {r.title}
          </Text>
          <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink2 }}>
            {r.group_name ? parseClassName(r.group_name).title : 'Your personal roadmap'}
          </Text>
        </View>
        <Icon as={ArrowRight} size={18} color={colors.ink3} />
      </View>
      {r.free_units != null && (
        <View style={{ marginTop: 12 }}>
          <Chip label={`Free: first ${r.free_units} stops`} />
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
        <Icon as={r.current ? MapPin : Check} size={14} color={r.current ? colors.accent : colors.good} />
        <Text variant="footnote" numberOfLines={1} style={{ flex: 1, color: colors.ink2 }}>
          {where}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 6 }}>
        <Text variant="caption" weight="medium" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
          {r.lessons_done}/{r.lessons_total} lessons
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
