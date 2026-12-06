import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { ArrowRight, Bell, Compass, Flame, X } from 'lucide-react-native';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Mako } from '@/components/mascot/Mako';
import { SectionTile } from '@/components/shell/SectionTile';
import type { Section } from '@/components/shell/sections';
import { Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { art } from '@/design/assets';
import { useColors, useScheme } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useNotifications } from '@/lib/api/assignments';
import { apiUrl } from '@/lib/api/client';
import type { Profile } from '@/lib/api/types';
import { normalCase } from '@/lib/groups';
import type { MakoMood } from '@/lib/mako';
import { useSeason } from '@/lib/season';

// Home as a launch pad (after the SATASHKENT app's): who you are and your
// streak; Mako's line; a banner of nudges; today's plan; shortcuts into the
// sections; then, further down, what there is to read (`cards.tsx`).

/** A section's heading on Home: a short bar of the brand, then the word. */
export function SectionHeading({ children }: { children: string }) {
  const colors = useColors();
  return (
    <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
      <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: colors.primary }} />
      <Text variant="title2" style={{ color: colors.title }}>
        {children}
      </Text>
    </View>
  );
}

// --- Header ---

/** The top of Home: the person (their picture opens Me), their level, the streak and the bell. */
export function StudentHeader({ profile, level, streak, atRisk }: { profile: Profile; /** "Level 4 · Explorer", once known. */ level?: string; streak?: number; /** Today hasn't continued the streak yet. */ atRisk?: boolean }) {
  const colors = useColors();
  const unread = useNotifications(true).data?.unread ?? 0;
  const chip = { height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface } as const;
  return (
    <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable onPress={() => router.navigate('/profile')} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${profile.first_name} ${profile.last_name}, profile`}>
        <Avatar kind={profile.kind} firstName={profile.first_name} lastName={profile.last_name} id={profile.id} photoUrl={apiUrl(profile.photo_url)} />
      </Pressable>
      <View style={{ flex: 1 }} accessible accessibilityRole="header" accessibilityLabel={`Home. ${normalCase(profile.first_name)}${level ? `, ${level}` : ''}`}>
        <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
          Hi, {normalCase(profile.first_name)}
        </Text>
        {level && (
          <Text variant="caption" numberOfLines={1} style={{ color: colors.ink2 }}>
            {level}
          </Text>
        )}
      </View>
      {streak != null && (
        <Tappable onPress={() => router.push('/progress')} radius={22} surfaceStyle={{ ...chip, flexDirection: 'row', gap: 6, paddingHorizontal: 14 }} accessibilityRole="button" accessibilityLabel={`Streak: ${streak} ${streak === 1 ? 'day' : 'days'}${atRisk ? ', not continued today yet' : ''}. Opens your progress`}>
          <Icon as={Flame} size={20} color={streak > 0 && !atRisk ? colors.orange : colors.ink3} />
          <Text variant="callout" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
            {streak}
          </Text>
        </Tappable>
      )}
      <Tappable onPress={() => router.push('/notifications')} radius={22} surfaceStyle={{ ...chip, width: 44 }} accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
        <Icon as={Bell} size={20} color={colors.ink2} />
        {unread > 0 && (
          <View style={{ position: 'absolute', top: 4, right: 3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface }}>
            <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 10, lineHeight: 13, color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
              {unread > 9 ? '9+' : unread}
            </Text>
          </View>
        )}
      </Tappable>
    </View>
  );
}

// --- Mako ---

/** Mako and what he has to say today, in one line; pressing it takes his first step. */
export function MakoLine({ mood }: { mood: MakoMood }) {
  const colors = useColors();
  const { season } = useSeason();
  const step = mood.steps[0];
  const go = step ? () => (step.to ? router.push(step.to) : step.onPress?.()) : undefined;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Mako emotion={mood.emotion} size={64} season={season} />
      <Tappable
        onPress={go}
        disabled={!go}
        radius={18}
        style={{ flex: 1 }}
        surfaceStyle={{ borderRadius: 18, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10, gap: 2 }}
        accessibilityRole={go ? 'button' : 'text'}
        accessibilityLabel={`Mako: ${mood.headline}. ${mood.message}`}
        accessibilityHint={step ? step.title : undefined}>
        <Text variant="callout" weight="bold" numberOfLines={2} style={{ color: colors.ink }}>
          {mood.headline}
        </Text>
        <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2 }}>
          {mood.message}
        </Text>
        {step && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
            <Text variant="footnote" weight="bold" numberOfLines={1} style={{ color: colors.accent, flexShrink: 1 }}>
              {step.title}
            </Text>
            <Icon as={ArrowRight} size={14} color={colors.accent} />
          </View>
        )}
      </Tappable>
    </View>
  );
}

// --- Banner ---

export type Slide = {
  key: string;
  /** The small word over the headline. */
  label: string;
  title: string;
  action: string;
  picture: keyof typeof art;
  to?: Href;
  /** One of the tabs: switched to, not pushed. */
  tab?: boolean;
  onPress?: () => void;
};

/**
 * What the banner shows, by what the person has and hasn't done (rules, like
 * Mako's). Every slide leads to a screen that exists.
 */
export function chooseSlides({ competition, book, needsRoadmap, roadmap, hasExamDate, wordsDue, enrolled, level, onSetDate }: { /** One that is on now and not handed in, or the next to open. */ competition?: { id: string; title: string; live: boolean; mine: boolean } | null; /** The book being read, if one is begun and not finished. */ book?: { id: string; title: string; page: number; pages: number } | null; needsRoadmap: boolean; roadmap?: { id: string; title: string; stop?: string } | null; /** null: not known (offline). */ hasExamDate: boolean | null; wordsDue: number; enrolled: boolean; level?: number; onSetDate: () => void }): Slide[] {
  const slides: Slide[] = [];
  if (competition) slides.push({ key: 'competition', label: competition.live ? 'Live now' : 'Coming up', title: competition.title, action: competition.live ? (competition.mine ? 'Continue' : 'Take part') : 'See the details', picture: 'competitionsHeader', to: { pathname: '/competitions/[id]', params: { id: competition.id } } });
  if (needsRoadmap) slides.push({ key: 'onboarding', label: 'Your roadmap', title: 'Draw your road to the SAT', action: 'Answer a few questions', picture: 'roadmapHeader', to: '/onboarding' });
  else if (roadmap) slides.push({ key: 'roadmap', label: 'Your road', title: roadmap.stop ? `Next stop: ${roadmap.stop}` : roadmap.title, action: 'Open the map', picture: 'roadmapHeader', to: { pathname: '/roadmap/[id]', params: { id: roadmap.id } } });
  if (book) slides.push({ key: 'book', label: 'Keep reading', title: book.title, action: `Page ${book.page} of ${book.pages}`, picture: 'libraryHeader', to: { pathname: '/library/[id]', params: { id: book.id } } });
  if (hasExamDate === false) slides.push({ key: 'date', label: 'Exam date', title: 'When is your SAT?', action: 'Set the date', picture: 'universitiesHeader', onPress: onSetDate });
  slides.push({ key: 'rush', label: 'Question Rush', title: 'Beat the SAT’s clock', action: 'Play a round', picture: 'practiceHeader', to: '/bank' });
  slides.push(wordsDue > 0 ? { key: 'words', label: 'Words', title: `${wordsDue} ${wordsDue === 1 ? 'word is' : 'words are'} waiting`, action: 'Study now', picture: 'wordsHeader', to: '/vocab/study' } : { key: 'words', label: 'Words', title: 'Words that stick', action: 'Open Words', picture: 'wordsHeader', to: '/words', tab: true });
  if (!enrolled) slides.push({ key: 'level-check', label: 'Level Check', title: 'Find your real level', action: 'Take the test', picture: book ? 'universitiesHeader' : 'libraryHeader', to: '/level-check' });
  slides.push({ key: 'progress', label: 'Your progress', title: level ? `Level ${level} and climbing` : 'Levels, streaks, trophies', action: 'See what you’ve earned', picture: competition ? 'practiceHeader' : 'competitionsHeader', to: '/progress' });
  return slides.slice(0, 6);
}

const BANNER = 176;
const TURN_MS = 5000;

/**
 * The banner: one slide at a time, swiped sideways, each a night scene with a
 * headline and where it leads. It turns by itself once through, then rests
 * (nothing here moves without end); touching it stops the turning.
 */
export function Banner({ slides }: { slides: Slide[] }) {
  const colors = useColors();
  const pager = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const [turning, setTurning] = useState(true);
  const reduceMotion = useReducedMotion();
  const gradient = useId();
  const count = slides.length;

  useEffect(() => {
    if (!turning || !width || count < 2) return;
    const timer = setTimeout(() => {
      const next = page + 1;
      // Back at the first after the last, and that was the one turn.
      if (next >= count) setTurning(false);
      // With Reduce Motion on, the next slide takes the place of this one without sliding in.
      pager.current?.scrollTo({ x: (next % count) * width, animated: !reduceMotion });
    }, TURN_MS);
    return () => clearTimeout(timer);
  }, [turning, width, count, page, reduceMotion]);

  if (!count) return null;
  const open = (s: Slide) => (s.to ? (s.tab ? router.navigate(s.to) : router.push(s.to)) : s.onPress?.());
  return (
    <View style={{ gap: 10 }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: BANNER, borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.primaryDeep }}>
        {width > 0 && (
          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScrollBeginDrag={() => setTurning(false)}
            onScroll={(e) => {
              const p = Math.round(e.nativeEvent.contentOffset.x / width);
              if (p !== page) setPage(p);
            }}
            scrollEventThrottle={32}>
            {slides.map((s) => (
              <Pressable key={s.key} onPress={() => open(s)} accessibilityRole="button" accessibilityLabel={`${s.label}: ${s.title}. ${s.action}`} style={{ width, height: BANNER }}>
                <Image source={art[s.picture]} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} contentFit="cover" contentPosition="right" aria-hidden />
                {/* The words sit on the left: the scene darkens under them. */}
                <Svg width="100%" height="100%" style={{ position: 'absolute' }}>
                  <Defs>
                    <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor="#1a0540" stopOpacity={0.9} />
                      <Stop offset="0.55" stopColor="#1a0540" stopOpacity={0.45} />
                      <Stop offset="1" stopColor="#1a0540" stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
                </Svg>
                <View style={{ flex: 1, justifyContent: 'flex-end', padding: 18, paddingRight: '34%', gap: 4 }}>
                  <Text variant="micro" style={{ color: '#ffffff', opacity: 0.8 }}>
                    {s.label}
                  </Text>
                  <Text variant="title2" numberOfLines={2} style={{ color: '#ffffff' }}>
                    {s.title}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <Text variant="subhead" weight="bold" style={{ color: '#ffffff' }}>
                      {s.action}
                    </Text>
                    <Icon as={ArrowRight} size={16} color="#ffffff" />
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
      {count > 1 && (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`Slide ${page + 1} of ${count}`} style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {slides.map((s, i) => (
            <View key={s.key} style={{ width: i === page ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === page ? colors.primary : colors.track }} />
          ))}
        </View>
      )}
    </View>
  );
}

// --- Today's plan ---

export type PlanLine = { title: string; topic: string; detail?: string; to: Href };

/** Today's plan as one card to press, and a cross to put it away for today. */
export function PlanCard({ plan, loading, onDismiss }: { plan: PlanLine; loading: boolean; onDismiss: () => void }) {
  const colors = useColors();
  return (
    <View>
      <Tappable
        onPress={() => router.push(plan.to)}
        disabled={loading}
        radius={20}
        // Room on the right for the cross, which lies over the card's corner.
        surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingRight: 44, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface }}
        accessibilityRole="button"
        accessibilityLabel={loading ? 'Today’s plan, loading' : `Today’s plan: ${plan.title}. ${plan.topic}${plan.detail ? `, ${plan.detail}` : ''}`}>
        <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
          <Icon as={Compass} size={22} color={colors.onPrimary} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="micro" style={{ color: colors.accent }}>
            Today’s plan
          </Text>
          {loading ? (
            <View style={{ gap: 6, paddingTop: 2 }}>
              <Skeleton width="70%" height={18} />
              <Skeleton width="45%" />
            </View>
          ) : (
            <>
              <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
                {plan.title}
              </Text>
              <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2 }}>
                {[plan.topic, plan.detail].filter(Boolean).join(' · ')}
              </Text>
            </>
          )}
        </View>
      </Tappable>
      <Pressable onPress={onDismiss} hitSlop={6} accessibilityRole="button" accessibilityLabel="Not today" style={{ position: 'absolute', top: 2, right: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon as={X} size={18} color={colors.ink3} />
      </Pressable>
    </View>
  );
}

// --- Shortcuts and services ---

export type Shortcut = { section: Section; /** In place of the section's name. */ title?: string; line: string; /** Where it leads, if not the section's own place. */ to?: Href; tab?: boolean };

const open = (to: Href, tab?: boolean) => (tab ? router.navigate(to) : router.push(to));

/** Four ways in, two by two: a section's name, a line about it now, its tile in the corner. */
export function Shortcuts({ items }: { items: Shortcut[] }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {items.map(({ section, title, line, to, tab }) => (
        <Tappable
          key={section.key}
          onPress={() => open(to ?? section.href, to ? tab : section.tab)}
          radius={20}
          style={{ flexGrow: 1, flexBasis: '45%' }}
          surfaceStyle={{ flex: 1, minHeight: 116, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, justifyContent: 'space-between', gap: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`${title ?? section.label}. ${line}`}>
          <View>
            <Text variant="headline" numberOfLines={2} style={{ color: colors.ink }}>
              {title ?? section.label}
            </Text>
            <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2, marginTop: 2 }}>
              {line}
            </Text>
          </View>
          <View style={{ alignSelf: 'flex-end', marginRight: -2, marginBottom: -2 }}>
            <SectionTile icon={section.icon} hue={section.hue} size={40} />
          </View>
        </Tappable>
      ))}
    </View>
  );
}

export type Service = { section: Section; /** A few words on the tile's corner: "12 due". */ badge?: string };

/** The other sections as a row of large tiles in their colours, swiped sideways. */
export function Services({ items }: { items: Service[] }) {
  const colors = useColors();
  const scheme = useScheme();
  return (
    // Runs to the screen's edges: the row starts in line with the page and scrolls out under them.
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
      {items.map(({ section, badge }) => {
        // As SectionTile: the glyph and the word take the end opposite the hue's.
        const ink = section.hue === 'primary' ? colors.onPrimary : scheme === 'dark' ? '#17151c' : '#ffffff';
        return (
          <Tappable key={section.key} onPress={() => open(section.href, section.tab)} radius={22} surfaceStyle={{ width: 132, height: 108, backgroundColor: colors[section.hue], padding: 12, justifyContent: 'space-between', overflow: 'hidden' }} accessibilityRole="button" accessibilityLabel={badge ? `${section.label}, ${badge}` : section.label}>
            <View aria-hidden style={{ position: 'absolute', right: -14, bottom: -14, opacity: 0.22 }}>
              <Icon as={section.icon} size={84} color={ink} strokeWidth={1.5} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Icon as={section.icon} size={22} color={ink} strokeWidth={2} />
              {badge && <Badge ink={ink}>{badge}</Badge>}
            </View>
            <Text variant="callout" weight="bold" numberOfLines={2} style={{ color: ink }}>
              {section.label}
            </Text>
          </Tappable>
        );
      })}
    </ScrollView>
  );
}

function Badge({ ink, children }: { ink: string; children: ReactNode }) {
  return (
    <View style={{ borderRadius: 999, borderWidth: 1.5, borderColor: ink, paddingHorizontal: 8, paddingVertical: 1 }}>
      <Text variant="caption" style={{ color: ink, fontVariant: ['tabular-nums'] }}>
        {children}
      </Text>
    </View>
  );
}

