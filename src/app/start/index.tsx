import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND, ShieldMark, TAGLINE } from '@/components/brand/Logo';
import { Button } from '@/components/Button';
import { HabitArt, JourneyArt, ResultArt } from '@/components/start/IntroArt';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useUniversities } from '@/lib/api/universities';

// The first thing a new phone shows: what the app is, in three slides, then
// straight into the questions. No account is asked for until the end; someone
// who has one goes to sign in from here.

const SLIDES: { title: string; text: string; art: () => ReactNode }[] = [
  { title: 'A road to your dream university', text: 'Country by country, stop by stop: every lesson you finish moves you closer to the place you chose.', art: JourneyArt },
  { title: 'Practice that feels like the real SAT', text: 'Full tests on the SAT’s own clock, even without the internet, and every question explained afterwards.', art: ResultArt },
  { title: 'A little every day', text: 'Words that come back just before you forget them, a streak to keep, levels to climb.', art: HabitArt },
];

export default function IntroScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  // Asked for now, so the dream-university question knows whether it can be put.
  useUniversities();

  const last = page === SLIDES.length - 1;
  const begin = () => router.push('/start/questions');
  const next = () => {
    if (last) begin();
    else pager.current?.scrollTo({ x: (page + 1) * width, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.primary }}>
      <View accessible accessibilityRole="header" accessibilityLabel={`${BRAND}. ${TAGLINE}`} style={{ paddingTop: insets.top + 20, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <ShieldMark size={44} color={colors.onPrimary} />
        <View>
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 26, lineHeight: 30, letterSpacing: 1.2, color: colors.onPrimary }}>
            {BRAND}
          </Text>
          <Text variant="footnote" style={{ color: colors.onPrimary, opacity: 0.85 }}>
            {TAGLINE}
          </Text>
        </View>
      </View>

      <View style={{ flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24, paddingBottom: insets.bottom + 8 }}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          // Android reports the page while it settles; iOS at the end of the swipe.
          onScroll={(e) => {
            const p = Math.round(e.nativeEvent.contentOffset.x / width);
            if (p !== page) setPage(p);
          }}
          scrollEventThrottle={32}
          style={{ flex: 1 }}>
          {SLIDES.map(({ title, text, art: Art }, i) => (
            <ScrollView key={title} style={{ width }} contentContainerStyle={{ paddingHorizontal: 24, gap: 20, flexGrow: 1, justifyContent: 'center' }} accessibilityLabel={`${i + 1} of ${SLIDES.length}`}>
              <Art />
              <View style={{ gap: 8 }}>
                <Text variant="title" accessibilityRole="header" style={{ color: colors.title, textAlign: 'center' }}>
                  {title}
                </Text>
                <Text variant="body" style={{ color: colors.ink2, textAlign: 'center' }}>
                  {text}
                </Text>
              </View>
            </ScrollView>
          ))}
        </ScrollView>

        <View accessible accessibilityRole="progressbar" accessibilityLabel={`Slide ${page + 1} of ${SLIDES.length}`} style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 16 }}>
          {SLIDES.map((s, i) => (
            <View key={s.title} style={{ width: i === page ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === page ? colors.primary : colors.track }} />
          ))}
        </View>

        <View style={{ paddingHorizontal: 20, gap: 4, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <Button label={last ? 'Get started' : 'Next'} onPress={next} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Button label="I have an account" variant="plain" onPress={() => router.push('/sign-in')} />
            {!last && <Button label="Skip" variant="plain" onPress={begin} />}
          </View>
        </View>
      </View>
    </View>
  );
}
