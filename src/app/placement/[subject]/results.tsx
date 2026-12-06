import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, House, Minus, ShieldCheck, X, type LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuestionGrid, type NavItem } from '@/components/assessment/QuestionGrid';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors, withAlpha, type Palette } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useLeavePlacement } from '@/lib/navigation';
import { LEVEL_SCORE_BAND } from '@/lib/scoring';
import { useSession } from '@/lib/session-context';
import type { DisplayLevel, PlacementSubject, QuestionOutcome } from '@/lib/types';

const LEVELS: DisplayLevel[] = ['Foundation', 'Pre-SAT', 'Advanced'];
const STATE: Record<QuestionOutcome, NavItem['state']> = { correct: 'right', incorrect: 'wrong', skipped: 'blank' };

// The Level Check's result, a normal screen again: the recommended level on
// the brand's deep purple with where it sits on the three-step scale, and an
// estimated score out of 800 that always falls inside that level's band
// (lib/scoring.ts); how many answers were right, wrong and blank; then every
// question, each opening with its explanation.
export default function ResultsScreen() {
  const { subject } = useLocalSearchParams<{ subject: PlacementSubject }>();
  const { state } = useSession();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  // Home; in the first run, back to the offer, which now shows this result.
  const { href: home, leave: goHome, firstRun } = useLeavePlacement();

  // Nothing to show (opened directly, or the results were cleared).
  if (state.status !== 'submitted' || !state.results) {
    return <Redirect href={home} />;
  }

  const { level, score, perQuestion } = state.results;
  const reached = LEVELS.indexOf(level);
  // Where the score sits inside its own level's step of the scale.
  const [lowest, highest] = LEVEL_SCORE_BAND[level];
  const along = highest > lowest ? (score - lowest) / (highest - lowest) : 0;
  const count = (o: QuestionOutcome) => state.questions.filter((q) => perQuestion[q.id] === o).length;
  const counts: { n: number; label: string; tone: keyof Palette; icon: LucideIcon }[] = [
    { n: count('correct'), label: 'right', tone: 'good', icon: Check },
    { n: count('incorrect'), label: 'wrong', tone: 'bad', icon: X },
    { n: count('skipped'), label: 'blank', tone: 'ink2', icon: Minus },
  ];
  const soft = withAlpha('#ffffff', 0.78);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={{ height: 52, justifyContent: 'center', paddingHorizontal: 6 }}>
        <Pressable onPress={goHome} accessibilityRole="button" accessibilityLabel={firstRun ? 'Back to your plan' : 'Home'} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
          <Icon as={firstRun ? ArrowLeft : House} size={22} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32, gap: 14 }}>
        {/* The same deep purple in both themes, so its text is always white. */}
        <View accessible accessibilityRole="header" accessibilityLabel={`${subject === 'math' ? 'Math' : 'English'} Level Check. Recommended starting level: ${level}. Estimated score: about ${score} out of 800`} style={{ borderRadius: 24, backgroundColor: colors.primaryDeep, padding: 20 }}>
          <Text variant="micro" style={{ color: soft }}>
            {subject === 'math' ? 'Math' : 'English'} · Recommended starting level
          </Text>
          <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: fonts.extraBold, fontSize: 48, lineHeight: 56, letterSpacing: -1, color: '#ffffff', marginTop: 4 }}>
            {level}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 16 }}>
            {LEVELS.map((l, i) => (
              <View key={l} style={{ flex: 1 }}>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: i <= reached ? '#ffffff' : withAlpha('#ffffff', 0.22) }}>
                  {/* The score's place on the reached step. */}
                  {i === reached && <View style={{ position: 'absolute', top: -3, left: `${along * 100}%`, marginLeft: -7 * along, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.primaryDeep }} />}
                </View>
                <Text variant="caption" weight={i === reached ? 'bold' : 'medium'} numberOfLines={1} style={{ marginTop: 6, color: i === reached ? '#ffffff' : withAlpha('#ffffff', 0.6) }}>
                  {l}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: withAlpha('#ffffff', 0.18) }}>
            <View style={{ flex: 1 }}>
              <Text variant="callout" weight="bold" style={{ color: '#ffffff' }}>
                Estimated score
              </Text>
              <Text variant="caption" weight="medium" style={{ color: soft, marginTop: 2 }}>
                From this test, not an SAT score. Harder questions count more.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 36, lineHeight: 42, letterSpacing: -0.8, color: colors.gold, fontVariant: ['tabular-nums'] }}>
                {score}
              </Text>
              <Text variant="callout" weight="bold" style={{ color: soft }}>
                / 800
              </Text>
            </View>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {counts.map((c) => (
            <View key={c.label} accessible accessibilityLabel={`${c.n} ${c.label}`} style={{ flex: 1, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon as={c.icon} size={15} color={colors[c.tone]} strokeWidth={2.6} />
                <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                  {c.label}
                </Text>
              </View>
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 28, lineHeight: 34, color: colors[c.tone === 'ink2' ? 'ink' : c.tone], fontVariant: ['tabular-nums'] }}>
                {c.n}
              </Text>
            </View>
          ))}
        </View>

        <Card>
          <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
            Every question
          </Text>
          <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2, marginBottom: 14 }}>
            Open one to see the answer and why.
          </Text>
          <QuestionGrid
            items={state.questions.map((q, i) => ({ n: i + 1, state: STATE[perQuestion[q.id] ?? 'skipped'], marked: false }))}
            current={0}
            onGo={(n) => router.push({ pathname: '/placement/[subject]/review/[questionId]', params: { subject, questionId: String(state.questions[n - 1]!.id) } })}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6, marginTop: 14 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Key label="Right" swatch={{ backgroundColor: colors.goodTint }} />
            <Key label="Wrong" swatch={{ backgroundColor: colors.badTint, borderWidth: 1, borderColor: colors.bad }} />
            <Key label="Blank" swatch={{ borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong }} />
          </View>
        </Card>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon as={ShieldCheck} size={16} color={colors.ink3} />
          <Text variant="footnote" style={{ flex: 1, color: colors.ink3 }}>
            {firstRun ? 'Your level and score are kept on this phone for your plan. The answers are not: look through them now.' : 'Nothing was saved or sent anywhere: once you go home, this result is gone.'}
          </Text>
        </View>
        <Button label={firstRun ? 'Continue' : 'Done'} variant={firstRun ? 'primary' : 'secondary'} onPress={goHome} />
      </ScrollView>
    </View>
  );
}

function Key({ label, swatch }: { label: string; swatch: object }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[{ width: 14, height: 14, borderRadius: 4 }, swatch]} />
      <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
        {label}
      </Text>
    </View>
  );
}
