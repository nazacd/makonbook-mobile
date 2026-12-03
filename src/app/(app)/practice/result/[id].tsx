import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CircleAlert, CloudCheck, CloudUpload, Dumbbell, FileQuestion, type LucideIcon } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { QuestionGrid } from '@/components/assessment/QuestionGrid';
import { EmptyState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors, type Palette } from '@/design/colors';
import { fonts } from '@/design/typography';
import { isCorrect, slotKey } from '@/lib/practice/grade';
import { useLocalAttempts, usePackage, useServerAttempts, useUploadAttempts } from '@/lib/practice/hooks';
import { stagesOf, SUBJECT_LABEL, testName } from '@/lib/practice/run';
import type { Subject } from '@/lib/practice/types';

// An attempt's result: the estimated score, then each module's questions
// right, wrong or blank, each opening its review. A full test splits into its
// two sections; one section on its own is the score itself.
export default function PracticeResultScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const local = useLocalAttempts();
  useUploadAttempts(true);
  const attempt = local.data?.find((a) => a.id === id);
  const server = useServerAttempts(!attempt && !local.isPending);
  const fromServer = server.data?.find((a) => a.id === id);
  const shown = attempt ?? fromServer;
  const pkg = usePackage(attempt?.code ?? '', attempt?.version);

  if (local.isPending || (!attempt && server.isPending)) {
    return (
      <View className="flex-1 gap-4 bg-brand px-5 pt-4">
        <Skeleton width={180} height={64} />
        <Skeleton width="70%" height={20} />
        <Skeleton height={44} />
      </View>
    );
  }
  if (!shown) {
    return (
      <View className="flex-1 bg-brand px-5">
        <EmptyState icon={FileQuestion} title="Not on this phone" message="This result isn’t on this phone." />
      </View>
    );
  }

  const sections = shown.sections as Subject[];
  const full = shown.total != null;
  const only = sections[0]!;
  const answers = new Map((attempt?.answers ?? []).map((a) => [slotKey(a.subject, a.module, a.position), a.answer]));
  const sent: { icon: LucideIcon; tone: keyof Palette; text: string } | null = !attempt
    ? null
    : attempt.rejected
      ? { icon: CircleAlert, tone: 'bad', text: `Not sent to your teachers: ${attempt.rejected}` }
      : attempt.uploaded
        ? { icon: CloudCheck, tone: 'good', text: 'Sent to your teachers' }
        : { icon: CloudUpload, tone: 'ink3', text: 'Sends to your teachers when you’re online' };
  const score = full ? shown.total : shown.scores[only]?.score;
  // What the test marked wrong or left blank: it waits in the Training Hall.
  const wrongOrBlank = sections.reduce((n, sec) => n + Math.max(0, (shown.scores[sec]?.questions ?? 0) - (shown.scores[sec]?.raw ?? 0)), 0);

  return (
    <ScrollView className="flex-1 bg-brand" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 48, gap: 14 }}>
      <Stack.Screen options={{ title: testName(shown.title) }} />

      {/* The score, on the brand's purple in both themes: the one solid card of the page. */}
      <View style={{ borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.primaryDeep, padding: 18, gap: 12 }}>
        <Text variant="micro" style={{ color: 'rgba(255,255,255,0.75)' }}>
          Estimated score
        </Text>
        <View
          className="flex-row items-baseline gap-2.5"
          accessible
          accessibilityLabel={`Estimated ${full ? 'SAT' : SUBJECT_LABEL[only]} score ${score ?? 'unknown'} of ${full ? 1600 : 800}`}>
          <Text style={{ fontFamily: fonts.extraBold, fontSize: 64, lineHeight: 70, color: '#ffffff', fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
            {score ?? '–'}
          </Text>
          <Text variant="callout" style={{ color: 'rgba(255,255,255,0.75)' }}>
            of {full ? 1600 : 800}
          </Text>
        </View>
        {full ? (
          <View className="flex-row">
            {sections.map((s, i) => {
              const sc = shown.scores[s];
              return (
                <View key={s} className="flex-1 gap-1.5" style={i ? { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.22)', paddingLeft: 18 } : undefined}>
                  <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.85)' }}>
                    {SUBJECT_LABEL[s]}
                  </Text>
                  <Text style={{ fontFamily: fonts.extraBold, fontSize: 30, lineHeight: 34, color: '#ffffff', fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
                    {sc?.score ?? '–'}
                  </Text>
                  {sc && (
                    <Text variant="footnote" style={{ color: 'rgba(255,255,255,0.75)', fontVariant: ['tabular-nums'] }}>
                      {sc.raw} of {sc.questions} right
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        ) : (
          <View className="flex-row items-baseline gap-2">
            <Text variant="title3" style={{ color: '#ffffff' }}>
              {SUBJECT_LABEL[only]}
            </Text>
            {shown.scores[only] && (
              <Text variant="subhead" style={{ color: 'rgba(255,255,255,0.75)', fontVariant: ['tabular-nums'] }}>
                {shown.scores[only]!.raw} of {shown.scores[only]!.questions} right
              </Text>
            )}
          </View>
        )}
      </View>

      {sent && (
        <View className="flex-row items-center gap-2">
          <Icon as={sent.icon} size={17} color={colors[sent.tone]} />
          <Text variant="subhead" className="flex-1" style={{ color: colors.ink2 }}>
            {sent.text}
          </Text>
        </View>
      )}

      {pkg.data && attempt ? (
        stagesOf(pkg.data, sections).map((stage) => {
          const items = stage.module.questions.map((q) => {
            const given = answers.get(slotKey(stage.subject, stage.module.module, q.position));
            return { id: q.position, outcome: !given ? ('skipped' as const) : isCorrect(q, given) ? ('correct' as const) : ('incorrect' as const) };
          });
          const right = items.filter((x) => x.outcome === 'correct').length;
          const wrong = items.filter((x) => x.outcome === 'incorrect').length;
          const blank = items.length - right - wrong;
          return (
            <View key={`${stage.subject}-${stage.module.module}`} style={{ gap: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 }}>
              <View className="gap-0.5">
                <Text variant="title3" style={{ color: colors.ink, fontSize: 18, lineHeight: 23 }}>
                  {SUBJECT_LABEL[stage.subject]} · Module {stage.module.module}
                </Text>
                <Text variant="subhead" style={{ fontVariant: ['tabular-nums'] }}>
                  <Text variant="subhead" weight="semiBold" style={{ color: colors.good }}>
                    {right} right
                  </Text>
                  {wrong > 0 && (
                    <>
                      <Text variant="subhead" style={{ color: colors.ink3 }}>
                        {' · '}
                      </Text>
                      <Text variant="subhead" weight="semiBold" style={{ color: colors.bad }}>
                        {wrong} wrong
                      </Text>
                    </>
                  )}
                  {blank > 0 && (
                    <Text variant="subhead" style={{ color: colors.ink3 }}>
                      {' · '}
                      {blank} blank
                    </Text>
                  )}
                </Text>
              </View>
              <QuestionGrid
                items={items.map((item) => ({ n: item.id, state: item.outcome === 'correct' ? 'right' : item.outcome === 'incorrect' ? 'wrong' : 'blank', marked: false }))}
                current={0}
                onGo={(position) =>
                  router.push({
                    pathname: '/practice/review/[id]/[slot]',
                    params: { id, slot: slotKey(stage.subject, stage.module.module, position) },
                  })
                }
              />
            </View>
          );
        })
      ) : (
        <Text variant="subhead" style={{ color: colors.ink2 }}>
          Download this test again to go through the questions.
        </Text>
      )}

      {attempt && wrongOrBlank > 0 && <Button label="Repair them in the Training Hall" variant="tonal" icon={Dumbbell} onPress={() => router.push('/training')} />}

      <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
        Scores are an estimate from College Board’s practice tests; the real SAT adapts to you.
      </Text>
    </ScrollView>
  );
}
