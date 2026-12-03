import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Bell, BookOpen, CalendarDays, Flame, GraduationCap, KeyRound, LogOut, Map, Moon, ScanLine, Smartphone, Sun, Trophy, UserRound } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { Chip } from '@/components/Chip';
import type { ChipTone } from '@/components/Chip.types';
import { FloatingAction } from '@/components/FloatingAction';
import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { ProgressBar, ProgressRing } from '@/components/Progress';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Stat } from '@/components/Stat';
import { Wordmark } from '@/components/brand/Logo';
import { EMOTIONS, Mako, type Emotion, type MakoSeason } from '@/components/mascot/Mako';
import { EmptyState } from '@/components/States';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { achievementFrames, achievementItems, achievementPit, art, type AchievementItem, type ArtName } from '@/design/assets';
import { useColors, type Hue, type Palette } from '@/design/colors';
import { fonts, type TypeVariant } from '@/design/typography';
import { useAppearance } from '@/lib/appearance';

// The design kit: every shared piece of the interface on one screen, in this
// phone's own style (iOS or Android), to review in light and dark. Only in
// development builds; the route is guarded in the root layout.

const SURFACES: (keyof Palette)[] = ['bg', 'surface', 'surface2', 'tone0', 'tone1', 'tone2', 'tone3', 'tone4'];
const TEXTS: (keyof Palette)[] = ['ink', 'ink2', 'ink3', 'title', 'accent', 'good', 'watch', 'bad', 'info'];
const FILLS: (keyof Palette)[] = ['primary', 'primaryDeep', 'accentTint', 'track', 'fillGood', 'fillWatch', 'fillBad', 'gold', 'engine'];
const HUES: Hue[] = ['primary', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink', 'slate', 'math', 'english'];
const TYPE: TypeVariant[] = ['largeTitle', 'title', 'title2', 'title3', 'headline', 'body', 'callout', 'subhead', 'footnote', 'caption', 'micro'];
const TONES: ChipTone[] = ['neutral', 'primary', 'good', 'watch', 'bad', 'info', 'math', 'english'];
const SEASONS: MakoSeason[] = ['spring', 'summer', 'autumn', 'winter'];
const SCENES: ArtName[] = ['onboardingWorld', 'parentHero', 'roadmapHeader', 'competitionsHeader', 'libraryHeader', 'universitiesHeader', 'practiceHeader', 'wordsHeader'];
const SPOTS: ArtName[] = ['levelcheckMath', 'levelcheckEnglish', 'emptyAssignments', 'emptyNotifications', 'emptyCompetitions', 'emptyLibrary', 'emptySaved', 'emptyWordsDone', 'emptyDecks', 'offline', 'updateRequired', 'locked', 'celebrateTest', 'celebrateLevelup', 'celebrateStreak'];
const ITEMS: AchievementItem[] = ['experience_bottle', 'gold_ingot', 'diamond', 'campfire', 'bow', 'nether_star', 'enchanted_book', 'totem_of_undying'];

export default function KitScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const appearance = useAppearance();
  const [tab, setTab] = useState<'new' | 'progress' | 'passed'>('new');
  const [filters, setFilters] = useState<string[]>(['Math']);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [emotion, setEmotion] = useState<Emotion>('greet');
  const [season, setSeason] = useState<MakoSeason | null>('autumn');

  const toggle = (f: string) => setFilters((on) => (on.includes(f) ? on.filter((x) => x !== f) : [...on, f]));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 112, gap: 28 }}>
        <View style={{ gap: 12 }}>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {Platform.OS === 'ios' ? 'The iOS set: glass on chrome, grouped lists, continuous corners.' : 'The Android set: Material 3 tones, pills and ripples.'}
          </Text>
          <SegmentedControl
            accessibilityLabel="Appearance"
            value={appearance.mode}
            onChange={appearance.setMode}
            options={[
              { value: 'system', label: 'System', icon: Smartphone },
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
            ]}
          />
        </View>

        <Block title="Brand">
          <Wordmark />
        </Block>

        <Block title="Mako">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Mako emotion={emotion} season={season} size={132} />
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SEASONS.map((s) => (
                <Chip key={s} label={s} selected={season === s} onPress={() => setSeason(season === s ? null : s)} />
              ))}
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {EMOTIONS.map((e) => (
              <Chip key={e} label={e} selected={emotion === e} onPress={() => setEmotion(e)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {EMOTIONS.map((e) => (
              <View key={e} style={{ width: 118, alignItems: 'center' }}>
                <Mako emotion={e} size={104} label="" still />
                <Text variant="caption" style={{ color: colors.ink2 }}>
                  {e}
                </Text>
              </View>
            ))}
          </View>
        </Block>

        <Block title="Colour">
          <Swatches names={SURFACES} outlined />
          <Swatches names={FILLS} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {TEXTS.map((name) => (
              <Text key={name} variant="headline" style={{ color: colors[name] }}>
                {name}
              </Text>
            ))}
          </View>
          <Swatches names={HUES} />
        </Block>

        <Block title="Type">
          {TYPE.map((variant) => (
            <Text key={variant} variant={variant} style={{ color: colors.ink }}>
              {variant === 'micro' ? 'Micro label' : `${variant} · O‘zbekcha · Русский`}
            </Text>
          ))}
          <Text style={{ fontFamily: fonts.extraBold, fontSize: 52, lineHeight: 58, letterSpacing: -1.5, color: colors.ink, fontVariant: ['tabular-nums'] }}>1480</Text>
          <Text variant="body" style={{ color: colors.ink, fontStyle: 'italic' }}>
            Italic, as in a passage’s title.
          </Text>
        </Block>

        <Block title="Buttons">
          <Button label="Start the test" onPress={() => {}} />
          <Button label="Continue" variant="tonal" icon={BookOpen} onPress={() => {}} />
          <Button label="Take the Level Check" variant="secondary" onPress={() => {}} />
          <Button
            label="Loading for a moment"
            loading={loading}
            onPress={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1500);
            }}
          />
          <Button label="Not available" disabled onPress={() => {}} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            <Button label="Forgot password?" variant="plain" onPress={() => {}} />
            <Button label="Sign out" variant="destructive" icon={LogOut} onPress={() => {}} />
          </View>
        </Block>

        <Block title="Cards">
          <Card tint="orange" onPress={() => {}} accessibilityLabel="Next class, Foundation Math, today at 16:00">
            <View style={{ gap: 12 }}>
              <CardLabel icon={CalendarDays} label="Next class" hue="orange" />
              <View style={{ gap: 2 }}>
                <Text variant="title2" style={{ color: colors.ink }}>
                  Foundation Math
                </Text>
                <Text variant="subhead" style={{ color: colors.ink2 }}>
                  Today, 16:00 · Room 11
                </Text>
              </View>
            </View>
          </Card>
          <Card tint="amber">
            <View style={{ gap: 14 }}>
              <CardLabel icon={Flame} label="This week" hue="amber" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
                <ProgressRing value={0.64} fill="fillWatch" accessibilityLabel="Level progress">
                  <Text weight="extraBold" style={{ fontSize: 22, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                    7
                  </Text>
                </ProgressRing>
                <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Stat value={12} label="day streak" />
                  <Stat value="1 240" label="XP" />
                </View>
              </View>
            </View>
          </Card>
          <Card tint="teal">
            <View style={{ gap: 12 }}>
              <CardLabel icon={Map} label="Roadmap" hue="teal" />
              <Text variant="headline" style={{ color: colors.ink }}>
                Unit 3 · Linear equations
              </Text>
              <ProgressBar value={0.42} fill="teal" accessibilityLabel="Unit progress" />
            </View>
          </Card>
        </Block>

        <Block title="Lists">
          <Section title="Account" footer="Your parent code lets a parent follow your classes.">
            <ListRow icon={UserRound} label="Username" value="@aziza" onPress={() => {}} />
            <ListRow icon={KeyRound} label="Change password" separator onPress={() => {}} />
            <ListRow icon={Bell} label="Notifications" subtitle="Homework and exams" value="On" separator onPress={() => {}} />
            <ListRow icon={LogOut} label="Sign out" destructive separator onPress={() => {}} />
          </Section>
        </Block>

        <Block title="Choices">
          <SegmentedControl
            accessibilityLabel="Which tests"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'new', label: 'New', count: 4 },
              { value: 'progress', label: 'In progress', count: 1 },
              { value: 'passed', label: 'Passed', count: 12 },
            ]}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {['Math', 'English', 'Unsolved only'].map((f) => (
              <Chip key={f} label={f} selected={filters.includes(f)} onPress={() => toggle(f)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {TONES.map((tone) => (
              <Chip key={tone} label={tone} tone={tone} icon={tone === 'good' ? Trophy : undefined} />
            ))}
          </View>
        </Block>

        <Block title="Fields">
          <TextField label="Name" value={name} onChangeText={setName} placeholder="As your teacher writes it" hint="Shown to your teachers." />
          <TextField label="Username" prefix="@" defaultValue="aziza" autoCapitalize="none" />
          <TextField label="Password" secure defaultValue="12345" error="At least 8 characters." />
        </Block>

        <Block title="Progress">
          <ProgressBar value={0.9} fill="fillGood" accessibilityLabel="Attendance" />
          <ProgressBar value={0.72} fill="fillWatch" accessibilityLabel="Attendance" />
          <ProgressBar value={0.3} fill="fillBad" accessibilityLabel="Attendance" />
          <ProgressBar value={0.55} accessibilityLabel="Level" />
        </Block>

        <Block title="Empty state">
          <Card padding={0}>
            <EmptyState picture="emptyClasses" title="No classes yet" message="Once you join a group, your lessons show here." action={{ label: 'Take the Level Check', onPress: () => {} }} />
          </Card>
        </Block>

        <Block title="Floating layer">
          <View style={{ height: 300, borderRadius: 20, overflow: 'hidden' }}>
            <Image source={art.welcomeHero} style={{ flex: 1 }} contentFit="cover" aria-hidden />
            <Glass radius={22} style={{ position: 'absolute', left: 16, right: 16, bottom: 16, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Icon as={GraduationCap} size={18} color={colors.ink} />
              <Text variant="headline" style={{ color: colors.ink }}>
                {Platform.OS === 'ios' ? 'Glass over content' : 'A tone over content'}
              </Text>
            </Glass>
          </View>
          <Button label="Open a sheet" variant="tonal" onPress={() => router.push('/kit-sheet')} />
        </Block>

        <Block title="Artwork">
          {SCENES.map((name) => (
            <Image key={name} source={art[name]} style={{ width: '100%', aspectRatio: name === 'onboardingWorld' ? 1 : name === 'parentHero' ? 1168 / 880 : 1280 / 716, borderRadius: 20 }} contentFit="cover" aria-hidden />
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SPOTS.map((name) => (
              <Image key={name} source={art[name]} style={{ width: 110, height: 110 }} contentFit="contain" aria-hidden />
            ))}
          </View>
        </Block>

        <Block title="Achievements">
          <View style={{ borderRadius: 16, overflow: 'hidden' }}>
            <Image source={achievementPit} style={{ width: '100%', aspectRatio: 1200 / 750 }} contentFit="cover" aria-hidden />
            <View style={{ position: 'absolute', left: 12, right: 12, top: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {(['advancement', 'goal', 'challenge'] as const).map((shape, i) =>
                (['todo', 'done'] as const).map((state) => (
                  <View key={shape + state} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}>
                    <Image source={achievementFrames[shape][state]} style={{ position: 'absolute', width: 52, height: 52 }} contentFit="contain" aria-hidden />
                    <Image source={achievementItems[ITEMS[i]!]} style={{ width: 32, height: 32 }} aria-hidden />
                  </View>
                )),
              )}
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {ITEMS.map((item) => (
              <Image key={item} source={achievementItems[item]} style={{ width: 32, height: 32 }} aria-hidden />
            ))}
          </View>
          <Text style={{ fontFamily: fonts.pixel, fontSize: 18, color: colors.ink }}>Achievement Get! First Steps</Text>
          <Text style={{ fontFamily: fonts.pixelBold, fontSize: 18, color: colors.ink }}>Challenge Complete!</Text>
        </Block>
      </ScrollView>

      <FloatingAction
        icon={ScanLine}
        label="Scan"
        extended={Platform.OS !== 'ios'}
        onPress={() => {}}
        accessibilityHint="The main action floats here"
        style={{ position: 'absolute', right: 16, bottom: insets.bottom + 24 }}
      />
    </View>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ gap: 12 }}>
      <Text variant="title3" accessibilityRole="header" style={{ color: colors.title }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Swatches({ names, outlined = false }: { names: (keyof Palette)[]; outlined?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {names.map((name) => (
        <View key={name} style={{ width: 68, gap: 4 }}>
          <View style={{ height: 44, borderRadius: 10, backgroundColor: colors[name], borderWidth: outlined ? 1 : 0, borderColor: colors.lineStrong }} />
          <Text variant="caption" numberOfLines={1} style={{ color: colors.ink2 }}>
            {name}
          </Text>
        </View>
      ))}
    </View>
  );
}
