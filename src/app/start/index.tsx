import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND, ShieldMark, TAGLINE } from '@/components/brand/Logo';
import { Button } from '@/components/Button';
import { ClimbArt, JourneyArt, ResultArt, type IntroArtProps } from '@/components/start/IntroArt';
import { Text } from '@/components/Text';
import { art } from '@/design/assets';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useUniversities } from '@/lib/api/universities';

// The first thing a new phone shows: what the app is, in three slides, then
// straight into the questions. The brand on its purple; a sheet rising over it
// with one headline that stays while the slides turn; each slide a small phone
// showing its part of the app, a title and two lines; dots; one button, and a
// quiet Skip. No account is asked for until the end; someone who has one signs
// in from the top corner.

const SLIDES: { title: string; text: string; art: ComponentType<IntroArtProps> }[] = [
  { title: 'A road to your dream university', text: 'Country by country, stop by stop: every lesson moves you closer to the place you chose.', art: JourneyArt },
  { title: 'Practice that feels like the real SAT', text: 'Full tests on the SAT’s own clock, even offline, with every answer explained.', art: ResultArt },
  { title: 'Climb a little every day', text: 'Words that return just before you forget them, a streak to keep, boards to climb.', art: ClimbArt },
];

/** What a slide's title and two lines need under its picture: a first guess, until they are measured. */
const WORDS = 104;
/** Between a slide's picture and its words. */
const GAP = 14;
/**
 * The Sign in pill's fill: the sky's violet with a little white in it, and not
 * see-through, so a star of the sky behind it can't land on its letters.
 */
const SIGN_IN_FILL = '#59249E';
const SIGN_IN_PRESSED = '#6C3DA9';
/** The launch screen's fade: the first slide's picture waits for it. */
const AFTER_LAUNCH = 350;

export default function IntroScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  // The room the pager has, for the pictures' height.
  const [room, setRoom] = useState(0);
  // How far down the brand's part reaches: the sky behind it goes a little further, under the sheet's corners.
  const [head, setHead] = useState(0);
  // How tall each slide's words came out (a narrow phone or large text wraps them onto more lines).
  const [words, setWords] = useState<number[]>(() => SLIDES.map(() => WORDS));
  // Which slides have been the one on screen: each picture plays its entrance once.
  const [shown, setShown] = useState<boolean[]>(() => SLIDES.map(() => false));
  // Asked for now, so the dream-university question knows whether it can be put.
  useUniversities();

  useEffect(() => {
    const show = () => setShown((was) => (was[page] ? was : was.map((s, i) => s || i === page)));
    if (page !== 0) {
      show();
      return;
    }
    const timer = setTimeout(show, AFTER_LAUNCH);
    return () => clearTimeout(timer);
  }, [page]);

  const last = page === SLIDES.length - 1;
  const begin = () => router.push('/start/questions');
  const next = () => {
    if (last) begin();
    else pager.current?.scrollTo({ x: (page + 1) * width, animated: true });
  };
  // The picture takes the room the words leave: the tallest slide's words in
  // full, and the same picture height on every slide. Where the words need
  // more (a narrow phone, large text), the picture gives way: a shorter phone.
  const stage = Math.min(300, Math.max(150, room - Math.max(...words) - GAP));

  return (
    <View style={{ flex: 1, backgroundColor: colors.primary }}>
      {/* Behind the brand: a night sky, its own violet in both themes (the purple under it shows until it has loaded). */}
      {head > 0 && <Image source={art.startSky} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: head + 40 }} contentFit="cover" contentPosition="top" transition={150} aria-hidden />}

      <View onLayout={(e) => setHead(e.nativeEvent.layout.y + e.nativeEvent.layout.height)} style={{ paddingTop: insets.top + 4 }}>
        <View style={{ alignItems: 'flex-end', paddingHorizontal: 8 }}>
          <Pressable onPress={() => router.push('/sign-in')} accessibilityRole="button" accessibilityLabel="Sign in" accessibilityHint="For someone who already has an account" hitSlop={6} style={({ pressed }) => ({ minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, backgroundColor: pressed ? SIGN_IN_PRESSED : SIGN_IN_FILL })}>
            <Text variant="footnote" weight="bold" maxFontSizeMultiplier={1.3} style={{ color: colors.onPrimary }}>
              Sign in
            </Text>
          </Pressable>
        </View>
        <View accessible accessibilityRole="header" accessibilityLabel={`${BRAND}. ${TAGLINE}`} style={{ paddingTop: 2, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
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
      </View>

      <View style={{ flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 22, paddingBottom: insets.bottom + 8 }}>
        {/* Said once, over all three slides. */}
        <View style={{ paddingHorizontal: 24, gap: 4, paddingBottom: 14 }}>
          <Text variant="title" accessibilityRole="header" maxFontSizeMultiplier={1.2} style={{ color: colors.title, textAlign: 'center' }}>
            Your road to 1600 starts here
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center' }}>
            Everything you need for the SAT, in one app.
          </Text>
        </View>

        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          // Android reports the page while it settles; iOS at the end of the swipe.
          onScroll={(e) => {
            const p = Math.round(e.nativeEvent.contentOffset.x / width);
            if (p !== page) setPage(p);
          }}
          scrollEventThrottle={32}
          style={{ flex: 1 }}>
          {SLIDES.map(({ title, text, art: Art }, i) => (
            <ScrollView key={title} style={{ width }} contentContainerStyle={{ paddingHorizontal: 24, gap: GAP, flexGrow: 1, justifyContent: 'center' }} accessibilityLabel={`${i + 1} of ${SLIDES.length}`}>
              {room > 0 && <Art height={stage} shown={shown[i]!} />}
              <View
                style={{ gap: 4 }}
                onLayout={(e) => {
                  const h = Math.ceil(e.nativeEvent.layout.height);
                  setWords((was) => (was[i] === h ? was : was.map((w, j) => (j === i ? h : w))));
                }}>
                <Text variant="title2" accessibilityRole="header" style={{ color: colors.title, textAlign: 'center' }}>
                  {title}
                </Text>
                <Text variant="callout" style={{ color: colors.ink2, textAlign: 'center' }}>
                  {text}
                </Text>
              </View>
            </ScrollView>
          ))}
        </ScrollView>

        <View accessible accessibilityRole="progressbar" accessibilityLabel={`Slide ${page + 1} of ${SLIDES.length}`} style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 14 }}>
          {SLIDES.map((s, i) => (
            <Dot key={s.title} on={i === page} />
          ))}
        </View>

        <View style={{ paddingHorizontal: 20, gap: 2, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <Button label={last ? 'Get started' : 'Next'} onPress={next} />
          {/* Kept in place on the last slide, where there is nothing left to skip, so the button above doesn't move. */}
          <View style={{ alignItems: 'center', opacity: last ? 0 : 1 }} pointerEvents={last ? 'none' : 'auto'} accessibilityElementsHidden={last} importantForAccessibility={last ? 'no-hide-descendants' : 'auto'}>
            <Button label="Skip" variant="plain" onPress={begin} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** A pager dot; the current one is a pill, and it stretches as the page turns. */
function Dot({ on }: { on: boolean }) {
  const colors = useColors();
  const wide = useAnimatedStyle(() => ({ width: withTiming(on ? 24 : 8, { duration: 200 }) }));
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: on ? colors.primary : colors.track }, wide]} />;
}
