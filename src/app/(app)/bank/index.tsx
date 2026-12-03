import { router } from 'expo-router';
import { BookOpenText, Calculator, ChevronRight, CircleCheck, Flame, History, Star, Target, type LucideIcon } from 'lucide-react-native';
import { RefreshControl, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, type Hue } from '@/design/colors';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { usePracticeStats, type PracticeStats, type Subject } from '@/lib/api/practiceSets';

// The question bank (the API's spec 22.8): the two subjects with how much of
// each is solved, then the student's analytics: four figures, the weekly
// trend, and per subject accuracy by topic and by difficulty. Open to every
// student with a phone number. It needs the connection.

type SubjectStats = PracticeStats['subjects']['math'];
const pct = (n: number, of: number) => (of ? Math.round((100 * n) / of) : 0);
const clock = (s: number) => {
  const r = Math.round(s);
  return r >= 60 ? `${Math.floor(r / 60)}m ${String(r % 60).padStart(2, '0')}s` : `${r}s`;
};

export default function QuestionBankScreen() {
  const colors = useColors();
  const stats = usePracticeStats();
  const s = stats.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={stats.isRefetching} onRefresh={() => stats.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <SubjectCard subject="english" title="Reading & Writing" icon={BookOpenText} hue="english" stats={s?.subjects.english} />
      <SubjectCard subject="math" title="Math" icon={Calculator} hue="math" stats={s?.subjects.math} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
        <Text variant="title2" accessibilityRole="header" style={{ color: colors.title }}>
          Your analytics
        </Text>
        <Button label="History" variant="plain" icon={History} onPress={() => router.push('/bank/history')} />
      </View>
      {!s ? (
        stats.isError ? (
          <ErrorState title="Couldn’t load your analytics" message={describeError(stats.error)} onRetry={() => stats.refetch()} retrying={stats.isFetching} />
        ) : (
          <>
            <Skeleton height={150} radius={20} />
            <Skeleton height={220} radius={20} />
          </>
        )
      ) : (
        <Analytics s={s} />
      )}
      <Text variant="caption" weight="medium" style={{ color: colors.ink3, textAlign: 'center', marginTop: 16 }}>
        SAT® is a registered trademark of the College Board, which is not affiliated with SATMAKON and does not endorse it.
      </Text>
    </ScrollView>
  );
}

function SubjectCard({ subject, title, icon, hue, stats }: { subject: Subject; title: string; icon: LucideIcon; hue: Hue; stats?: SubjectStats }) {
  const colors = useColors();
  const p = pct(stats?.solved ?? 0, stats?.total ?? 0);
  return (
    <Card tint={hue} onPress={() => router.push({ pathname: '/bank/[subject]', params: { subject } })} accessibilityLabel={`${title}. ${stats ? `${stats.solved} of ${stats.total} solved` : ''}. Opens its topics`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors[hue] }}>
          <Icon as={icon} size={22} color="#ffffff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title3" style={{ color: colors.ink }}>
            {title}
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {stats ? `${stats.solved.toLocaleString('en-US')} of ${stats.total.toLocaleString('en-US')} solved` : 'Loading…'}
          </Text>
        </View>
        <Text variant="headline" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {p}%
        </Text>
        <Icon as={ChevronRight} size={18} color={colors.ink3} />
      </View>
      <View style={{ marginTop: 12 }}>
        <ProgressBar value={p / 100} fill={hue === 'math' ? 'blue' : 'pink'} />
      </View>
    </Card>
  );
}

function Analytics({ s }: { s: PracticeStats }) {
  const colors = useColors();
  const accuracy = pct(s.correct, s.answers);
  const kpis: { label: string; value: string; note: string; icon: LucideIcon; onPress?: () => void }[] = [
    { label: 'Questions attempted', value: s.attempted.toLocaleString('en-US'), note: 'Different questions answered', icon: CircleCheck },
    { label: 'Current accuracy', value: `${accuracy}%`, note: s.answers ? `${s.correct} of ${s.answers} right` : 'No answers yet', icon: Target },
    { label: 'Saved questions', value: String(s.saved), note: 'Open them', icon: Star, onPress: () => router.push('/bank/saved') },
    { label: 'Study streak', value: String(s.streak), note: s.streak === 1 ? 'day in a row' : 'days in a row', icon: Flame },
  ];
  const totals = s.weeks.map((w) => ({ week: w.week, right: Object.values(w.correct).reduce((a, b) => a + b, 0), wrong: Object.values(w.wrong).reduce((a, b) => a + b, 0) }));
  const top = Math.max(4, ...totals.map((t) => t.right + t.wrong));
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {kpis.map((k) => {
          const body = (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon as={k.icon} size={14} color={colors.ink3} />
                <Text variant="caption" weight="medium" numberOfLines={1} style={{ flex: 1, color: colors.ink2 }}>
                  {k.label}
                </Text>
              </View>
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {k.value}
              </Text>
              <Text variant="caption" weight="medium" style={{ color: k.onPress ? colors.accent : colors.ink3 }}>
                {k.note}
              </Text>
            </>
          );
          const surface = { minHeight: 104, borderRadius: 16, backgroundColor: colors.surface2, padding: 14, gap: 2 };
          return k.onPress ? (
            <Tappable key={k.label} onPress={k.onPress} radius={16} style={{ width: '47%', flexGrow: 1 }} surfaceStyle={surface} accessibilityRole="button" accessibilityLabel={`${k.label}: ${k.value}. ${k.note}`}>
              {body}
            </Tappable>
          ) : (
            <View key={k.label} accessible accessibilityLabel={`${k.label}: ${k.value}. ${k.note}`} style={[{ width: '47%', flexGrow: 1 }, surface]}>
              {body}
            </View>
          );
        })}
      </View>
      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        From your answers in the question bank, level checks and homework. Mock tests aren’t counted here.
      </Text>

      <Card>
        <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
          Activity trend
        </Text>
        <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
          Right answers in green, wrong in red. Each bar is one week, from Monday.
        </Text>
        <View accessible accessibilityLabel={`The last ${totals.length} weeks: ${totals.map((t) => `${t.right} right and ${t.wrong} wrong`).join('; ')}`} style={{ height: 120, flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 14 }}>
          {totals.map((t) => (
            <View key={t.week} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <View style={{ width: '100%', height: 96, justifyContent: 'flex-end', borderRadius: 6, overflow: 'hidden', backgroundColor: colors.surface2 }}>
                <View style={{ height: `${(100 * t.wrong) / top}%`, backgroundColor: colors.fillBad }} />
                <View style={{ height: `${(100 * t.right) / top}%`, backgroundColor: colors.fillGood }} />
              </View>
              <Text allowFontScaling={false} style={{ fontFamily: fonts.medium, fontSize: 10, color: colors.ink3 }}>
                {Number(t.week.slice(8, 10))}/{Number(t.week.slice(5, 7))}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {(['english', 'math'] as const).map((k) => (
        <SubjectAnalytics key={k} title={k === 'english' ? 'Reading & Writing' : 'Math'} sub={s.subjects[k]} />
      ))}
    </>
  );
}

function SubjectAnalytics({ title, sub }: { title: string; sub: SubjectStats }) {
  const colors = useColors();
  const band = (p: number) => (p >= 85 ? 'fillGood' : p >= 60 ? 'fillWatch' : 'fillBad');
  return (
    <Card>
      <Text variant="title3" accessibilityRole="header" style={{ color: colors.ink }}>
        {title}
      </Text>
      <Text variant="micro" style={{ color: colors.ink3, marginTop: 12, marginBottom: 8 }}>
        Accuracy by topic
      </Text>
      {sub.domains.length === 0 ? (
        <Text variant="subhead" style={{ color: colors.ink3 }}>
          No answers yet. Topics show up here as you practise.
        </Text>
      ) : (
        <View style={{ gap: 12 }}>
          {sub.domains.map((d) => {
            const p = pct(d.correct, d.answers);
            return (
              <View key={d.domain} accessible accessibilityLabel={`${d.domain}: ${p}% right of ${d.answers} attempts`} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                  <Text variant="subhead" style={{ flex: 1, color: colors.ink }}>
                    {d.domain}
                  </Text>
                  <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
                    {d.answers} {d.answers === 1 ? 'attempt' : 'attempts'}
                  </Text>
                  <Text variant="headline" style={{ width: 48, textAlign: 'right', color: colors.ink, fontVariant: ['tabular-nums'] }}>
                    {p}%
                  </Text>
                </View>
                <ProgressBar value={p / 100} fill={band(p)} />
              </View>
            );
          })}
        </View>
      )}
      <Text variant="micro" style={{ color: colors.ink3, marginTop: 16, marginBottom: 4 }}>
        By difficulty · you and everyone
      </Text>
      {sub.difficulty.map((d, i) => (
        <View key={d.difficulty} accessible accessibilityLabel={`${d.difficulty}: ${d.answers ? `${pct(d.correct, d.answers)}% right` : 'no answers yet'}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.lineSoft }}>
          <Text variant="subhead" weight="semiBold" style={{ width: 70, color: colors.ink, textTransform: 'capitalize' }}>
            {d.difficulty}
          </Text>
          <View style={{ flex: 1 }}>
            <Text variant="footnote" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
              {d.answers ? `${pct(d.correct, d.answers)}% right` : 'No answers yet'}
              {d.site_accuracy != null ? ` · all ${Math.round(d.site_accuracy * 100)}%` : ''}
            </Text>
            <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
              {d.avg_seconds != null ? `${clock(d.avg_seconds)} a question` : 'No time yet'}
              {d.site_avg_seconds != null ? ` · all ${clock(d.site_avg_seconds)}` : ''}
            </Text>
          </View>
        </View>
      ))}
    </Card>
  );
}
