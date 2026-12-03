import { router } from 'expo-router';
import { Flame, Lock, Star } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { EmptyState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { DomainCard, SUBJECT_NAME } from '@/components/training/DomainCard';
import { useColors, withAlpha } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useNow } from '@/lib/clock';
import { useLocalAttempts, useUploadAttempts } from '@/lib/practice/hooks';
import { summarize, useAnswered, useResolved, type DomainSummary } from '@/lib/practice/mistakes';
import { masteredSkills, nextTrophy, streakOf, totalsOf, trophiesOf } from '@/lib/practice/training';
import type { Subject } from '@/lib/practice/types';

// The Training Hall (the web's): mastery repair. Every question the student's
// finished tests marked wrong, by topic and subtopic, each topic with a
// session that drills it; then the streak and the trophies that drilling
// earns. Worked out on the phone from the tests downloaded here, so it works
// offline; a test taken on another device joins once it is downloaded.

type Filter = 'all' | Subject;
type Sort = 'repair' | 'weakest' | 'az';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'math', label: 'SAT Math' },
  { value: 'english', label: 'Reading & Writing' },
];
const SORTS: { value: Sort; label: string }[] = [
  { value: 'repair', label: 'Most to repair' },
  { value: 'weakest', label: 'Weakest first' },
  { value: 'az', label: 'A–Z' },
];
const WEEK_MS = 7 * 24 * 60 * 60_000;

function sorted(domains: DomainSummary[], sort: Sort): DomainSummary[] {
  if (sort === 'repair') return domains; // summarize() already orders them so
  const list = [...domains];
  if (sort === 'weakest') return list.sort((a, b) => a.mastery - b.mastery || b.repair - a.repair || a.domain.localeCompare(b.domain));
  return list.sort((a, b) => a.domain.localeCompare(b.domain) || a.subject.localeCompare(b.subject));
}

export default function TrainingHallScreen() {
  const colors = useColors();
  const sync = useUploadAttempts(true);
  const local = useLocalAttempts();
  const { answered, attempts, isPending } = useAnswered();
  const { resolved, ready } = useResolved();
  const now = useNow();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('repair');

  const domains = useMemo(() => summarize(answered, resolved), [answered, resolved]);
  const totals = useMemo(() => totalsOf(domains), [domains]);
  const mastered = useMemo(() => masteredSkills(domains, answered, resolved), [domains, answered, resolved]);
  // Before the first sync, an empty list may just mean the server's attempts haven't arrived.
  const loading = isPending || !ready || (answered.length === 0 && (sync.isPending || local.isFetching));

  const since = new Date(now - WEEK_MS).toISOString();
  const streak = streakOf(
    attempts.map((a) => a.finished_at),
    resolved,
    now,
  );
  const trophies = trophiesOf(totals, Object.keys(resolved).length, streak);
  const next = nextTrophy(trophies);
  const shown = sorted(
    domains.filter((d) => filter === 'all' || d.subject === filter),
    sort,
  );
  const stats: { value: string | number; label: string }[] = [
    { value: `${Math.round(totals.mastery * 100)}%`, label: 'Overall mastery' },
    { value: totals.toDrill, label: `To drill · of ${totals.skills} tracked` },
    { value: totals.mastered, label: `Mastered · +${mastered.filter((m) => m.at >= since).length} this week` },
    { value: answered.filter((a) => !a.correct && a.at >= since).length, label: 'Wrong this week' },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Every question you get wrong or leave blank in a mock test lands here. Answer it again: each one you get right is resolved, and your mastery climbs.
      </Text>
      {loading ? (
        <>
          <Skeleton height={96} radius={16} />
          <Skeleton height={180} radius={20} />
          <Skeleton height={180} radius={20} />
        </>
      ) : answered.length === 0 ? (
        <View style={{ paddingTop: 24 }}>
          <EmptyState picture="emptySaved" title="Nothing to repair yet" message="Finish a mock test and every question you miss lands here, sorted by topic, ready to drill." action={{ label: 'Go to mock tests', onPress: () => router.navigate('/practice') }} />
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityLabel="At a glance">
            {stats.map((it) => (
              <View key={it.label} accessible accessibilityLabel={`${it.value}, ${it.label}`} style={{ width: '48%', flexGrow: 1, borderRadius: 14, backgroundColor: colors.surface2, paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 28, letterSpacing: -0.6, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {it.value}
                </Text>
                <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                  {it.label}
                </Text>
              </View>
            ))}
          </View>

          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Subject">
              {FILTERS.map((f) => (
                <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Order">
              {SORTS.map((s) => (
                <Chip key={s.value} label={s.label} selected={sort === s.value} onPress={() => setSort(s.value)} />
              ))}
            </View>
          </View>

          {shown.length > 0 ? (
            shown.map((d) => <DomainCard key={`${d.subject}|${d.domain}`} domain={d} />)
          ) : (
            <Card>
              <Text variant="headline" style={{ color: colors.ink, textAlign: 'center' }}>
                No {filter === 'math' ? 'SAT Math' : 'Reading & Writing'} questions yet
              </Text>
              <Text variant="footnote" style={{ color: colors.ink3, textAlign: 'center', marginTop: 4 }}>
                Finish a {filter === 'math' ? 'Math' : 'Reading and Writing'} section and what you miss shows up here.
              </Text>
            </Card>
          )}

          <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink2, paddingHorizontal: 4, marginTop: 10 }}>
            Your progress
          </Text>
          <Card tint="amber">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.watchTint }}>
                <Icon as={Flame} size={18} color={colors.amber} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="headline" style={{ color: colors.ink }}>
                  {streak.current} day streak
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {streak.current > 0 ? 'Keep drilling to extend it' : 'Drill a question to start one'}
                </Text>
              </View>
            </View>
            <View style={{ marginTop: 14, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                  Overall mastery
                </Text>
                <Text variant="caption" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  {Math.round(totals.mastery * 100)}%
                </Text>
              </View>
              <ProgressBar value={totals.mastery} accessibilityLabel="Overall mastery" />
              <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                {totals.mastered} of {totals.eligible} subtopics mastered
              </Text>
            </View>
          </Card>

          <Card padding={0}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 }}>
              <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
                Trophy shelf
              </Text>
              <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                {trophies.filter((t) => t.earned).length} of {trophies.length}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.lineSoft }}>
              {trophies.map((t) => (
                <View key={t.id} accessible accessibilityLabel={`${t.name}${t.earned ? ', earned' : `, locked: ${t.hint}, ${t.have} of ${t.need}`}`} style={{ width: '33.33%', minHeight: 92, alignItems: 'center', gap: 6, paddingHorizontal: 4, paddingVertical: 12 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: t.earned ? withAlpha(colors[t.accent], 0.16) : colors.surface2, opacity: t.earned ? 1 : 0.6 }}>
                    <Icon as={t.earned ? t.icon : Lock} size={t.earned ? 18 : 15} color={t.earned ? colors[t.accent] : colors.ink3} strokeWidth={2} />
                  </View>
                  <Text variant="caption" weight="medium" numberOfLines={2} style={{ textAlign: 'center', color: t.earned ? colors.ink : colors.ink3 }}>
                    {t.name}
                  </Text>
                </View>
              ))}
            </View>
            {next && (
              <View accessible accessibilityLabel={`Next trophy: ${next.name}. ${next.hint}. ${next.have} of ${next.need}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.lineSoft, paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{ width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.watchTint }}>
                  <Icon as={Star} size={15} color={colors.amber} strokeWidth={2} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="footnote" style={{ color: colors.ink }}>
                    Next: {next.name} · <Text variant="footnote" style={{ color: colors.ink3 }}>{next.hint}</Text>
                  </Text>
                  <ProgressBar value={next.have / next.need} fill="amber" height={4} />
                </View>
                <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                  {next.have}/{next.need}
                </Text>
              </View>
            )}
          </Card>

          {mastered.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink2, paddingHorizontal: 4 }}>
                Recently mastered
              </Text>
              {mastered.slice(0, 3).map(({ skill: s }) => (
                <View key={`${s.subject}|${s.domain}|${s.skill}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goodTint }}>
                    <Icon as={Star} size={12} color={colors.good} strokeWidth={2.4} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="footnote" numberOfLines={1} style={{ color: colors.ink }}>
                      {s.skill}
                    </Text>
                    <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                      {SUBJECT_NAME[s.subject]}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
          <Button label="Go to mock tests" variant="secondary" onPress={() => router.navigate('/practice')} />
        </>
      )}
    </ScrollView>
  );
}
