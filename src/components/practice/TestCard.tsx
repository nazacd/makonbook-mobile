import { Image, type ImageSource } from 'expo-image';
import { router } from 'expo-router';
import { Check, Download, History, Lock, RefreshCw, RotateCcw, WifiOff, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '@/components/Icon';
import { Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { testCovers } from '@/design/assets';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import type { LocalAttempt, Run } from '@/lib/practice/local';
import { formatBytes, SUBJECT_SHORT } from '@/lib/practice/run';
import type { CatalogTest } from '@/lib/practice/types';

// A mock test as a card (the web's cards/TestCard): a cover picture, the
// day's name over it with one line under it, a chip saying where the student
// stands, and the actions. Every mock test is the same full Digital SAT, so a
// card lists no modules or counts: one in progress shows how far it is as a
// bar along the cover's foot, a finished one its score. A test not open yet
// is the same card, greyed.
//
// The phone's own: a test is downloaded to be taken, also offline, so the
// cover's other corner says whether it is on the phone, how big it is, or
// that a newer version is waiting.

/** The test's cover: the same one every time, and the same one the web shows (its coverOf). */
export function coverOf(code: string): ImageSource {
  let h = 0;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return testCovers[h % testCovers.length]!;
}

type Tone = 'new' | 'due' | 'run' | 'done' | 'locked';
export type CoverChip = { text: string; tone: Tone; icon?: LucideIcon };

/** The chip's colours: fixed, they sit on a picture and not on the theme's surface. */
const CHIP: Record<Tone, { bg: string; ink: string }> = {
  new: { bg: 'rgba(255,255,255,0.95)', ink: '#3E008E' },
  due: { bg: '#b02440', ink: '#ffffff' },
  run: { bg: '#3E008E', ink: '#ffffff' },
  done: { bg: '#15803d', ink: '#ffffff' },
  locked: { bg: 'rgba(0,0,0,0.55)', ink: '#ffffff' },
};

/** What the cover's other corner says (the phone's): on the phone, its size, an update. */
export type CoverNote = { text: string; icon: LucideIcon; tone?: 'plain' | 'update' };

/** A card with a cover: the base of a mock test's card (and of work from a teacher). */
export function CoverCard({
  cover,
  name,
  line,
  chip,
  note,
  figure,
  progress,
  locked = false,
  label,
  children,
}: {
  cover: ImageSource;
  name: string;
  line: string;
  chip: CoverChip;
  note?: CoverNote;
  figure?: ReactNode;
  /** 0 to 1: a bar along the cover's foot. */
  progress?: number;
  locked?: boolean;
  /** What a screen reader says for the cover (the actions under it speak for themselves). */
  label: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const c = CHIP[chip.tone];
  return (
    <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
      <View accessible accessibilityRole="header" accessibilityLabel={label} style={{ aspectRatio: 16 / 9, backgroundColor: colors.primaryDeep }}>
        <Image source={cover} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" transition={150} aria-hidden />
        {/* A test not open yet is the same picture with most of its colour taken out: a grey laid over it that keeps the picture's light and dark and gives it its own lack of colour (a greyscale filter exists on Android only). */}
        {locked && <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#808080', opacity: 0.85, mixBlendMode: 'saturation' }} aria-hidden />}
        {/* The words are white on any picture: the cover darkens towards its foot (and all over when locked). */}
        <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
          <Defs>
            <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity={locked ? 0.35 : 0} />
              <Stop offset="0.45" stopColor="#000" stopOpacity={locked ? 0.4 : 0.1} />
              <Stop offset="1" stopColor="#000" stopOpacity={0.66} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#scrim)" />
        </Svg>

        <View style={{ position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ height: 26, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, borderRadius: 13, backgroundColor: c.bg }}>
            {chip.icon && <Icon as={chip.icon} size={12} strokeWidth={2.5} color={c.ink} />}
            <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: c.ink }}>
              {chip.text}
            </Text>
          </View>
          {note && (
            <View style={{ height: 26, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 13, backgroundColor: note.tone === 'update' ? '#b45309' : 'rgba(0,0,0,0.5)' }}>
              <Icon as={note.icon} size={12} strokeWidth={2.5} color="#ffffff" />
              <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 16, color: '#ffffff', fontVariant: ['tabular-nums'] }}>
                {note.text}
              </Text>
            </View>
          )}
        </View>

        <View style={{ position: 'absolute', left: 16, right: 16, bottom: progress != null ? 16 : 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: '#ffffff' }}>
              {name}
            </Text>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.82)' }}>
              {line}
            </Text>
          </View>
          {figure}
        </View>

        {progress != null && (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.25)' }} aria-hidden>
            <View style={{ height: 4, width: `${Math.max(0, Math.min(1, progress)) * 100}%`, backgroundColor: '#ffffff' }} />
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 }}>{children}</View>
    </View>
  );
}

// --- The actions under a cover ---

function Action({ label, onPress, primary = false, hint }: { label: string; onPress: () => void; primary?: boolean; hint: string }) {
  const colors = useColors();
  return (
    <Tappable
      onPress={onPress}
      radius={12}
      style={{ flex: 1 }}
      surfaceStyle={{ height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, backgroundColor: primary ? colors.primary : colors.surface, borderWidth: primary ? 0 : 1, borderColor: colors.lineStrong }}
      accessibilityRole="button"
      accessibilityLabel={hint}>
      <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: primary ? colors.onPrimary : colors.ink }}>
        {label}
      </Text>
    </Tappable>
  );
}

function IconAction({ icon, onPress, hint }: { icon: LucideIcon; onPress: () => void; hint: string }) {
  const colors = useColors();
  return (
    <Tappable onPress={onPress} radius={12} surfaceStyle={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong }} accessibilityRole="button" accessibilityLabel={hint}>
      <Icon as={icon} size={17} color={colors.ink2} />
    </Tappable>
  );
}

/** In place of an action: why there is none. */
function Reason({ text, icon }: { text: string; icon?: LucideIcon }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surface2 }}>
      {icon && <Icon as={icon} size={15} color={colors.ink3} />}
      <Text variant="subhead" weight="bold" style={{ color: colors.ink2, textAlign: 'center', flexShrink: 1 }}>
        {text}
      </Text>
    </View>
  );
}

const testPage = (code: string) => router.push({ pathname: '/practice/test/[code]', params: { code } });

/** What is on the phone of a test: nothing yet (its size), all of it, or an older version. */
export type OnPhone = { state: 'none'; bytes: number } | { state: 'saved' } | { state: 'update' };

function noteOf(on: OnPhone | undefined, offline: boolean): CoverNote | undefined {
  if (!on) return undefined;
  if (on.state === 'saved') return { text: 'On this phone', icon: Check };
  if (on.state === 'update') return { text: 'Update', icon: RefreshCw, tone: 'update' };
  if (offline) return { text: 'Needs internet', icon: WifiOff };
  return on.bytes > 0 ? { text: formatBytes(on.bytes), icon: Download } : undefined;
}

/** A test not taken yet. Start opens its page, where it is downloaded and begun. */
export function NewTestCard({ test, name, line, due, on, offline }: { test: CatalogTest; name: string; /** When it was published. */ line: string; /** A teacher set it: "9 Dec". */ due?: string; on: OnPhone; offline: boolean }) {
  const stuck = offline && on.state === 'none';
  return (
    <CoverCard
      cover={coverOf(test.code)}
      name={name}
      line={line}
      chip={due ? { text: `Due ${due}`, tone: 'due' } : { text: 'New', tone: 'new' }}
      note={noteOf(on, offline)}
      label={[name, due ? `due ${due}` : 'new', line, stuck ? 'needs internet to download' : on.state === 'none' && on.bytes ? `download, ${formatBytes(on.bytes)}` : on.state === 'update' ? 'update available' : 'on this phone'].filter(Boolean).join(', ')}>
      {stuck ? <Reason text="Connect to download it" icon={WifiOff} /> : <Action primary label="Start" hint={`Start ${name}`} onPress={() => testPage(test.code)} />}
    </CoverCard>
  );
}

/** A test half done: Continue goes straight back into it. */
export function RunTestCard({ run, name, line, due, modules, progress, onDiscard }: { run: Run; name: string; /** "Started 5 Dec". */ line: string; due?: string; /** How many modules the chosen sections have. */ modules: number; progress: number; onDiscard: () => void }) {
  const at = Math.min(modules, run.stage + 1);
  return (
    <CoverCard
      cover={coverOf(run.code)}
      name={name}
      line={line}
      chip={due ? { text: `Due ${due}`, tone: 'due' } : { text: 'In progress', tone: 'run' }}
      progress={progress}
      figure={
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.semiBold, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.92)' }}>
          Module {at} of {modules}
        </Text>
      }
      label={`${name}, in progress, module ${at} of ${modules}, ${line}`}>
      <Action primary label="Continue" hint={`Continue ${name}`} onPress={() => router.push({ pathname: '/practice/run/[code]', params: { code: run.code } })} />
      <IconAction icon={RotateCcw} hint={`Discard your progress in ${name}`} onPress={onDiscard} />
    </CoverCard>
  );
}

/** A test taken at least once: its latest score, the results, another try, every try. */
export function PassedTestCard({ code, name, latest, line, attempts, on, offline }: { code: string; name: string; latest: LocalAttempt; /** "Taken 5 Dec, 2 tries". */ line: string; attempts: number; on?: OnPhone; offline: boolean }) {
  const full = latest.total != null;
  const only = latest.sections[0]!;
  const score = full ? latest.total : latest.scores[only]?.score;
  return (
    <CoverCard
      cover={coverOf(code)}
      name={name}
      line={line}
      chip={{ text: 'Done', tone: 'done' }}
      note={on?.state === 'update' ? noteOf(on, offline) : undefined}
      figure={
        <View style={{ alignItems: 'flex-end' }}>
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 30, lineHeight: 32, letterSpacing: -0.6, color: '#ffffff', fontVariant: ['tabular-nums'] }}>
            {score ?? '—'}
          </Text>
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.78)' }}>
            {full ? 'of 1600' : `${SUBJECT_SHORT[only]}, of 800`}
          </Text>
        </View>
      }
      label={`${name}, done, ${score ?? 'no score'} of ${full ? 1600 : 800}, ${line}`}>
      <Action primary label="See results" hint={`See the results of ${name}`} onPress={() => router.push({ pathname: '/practice/result/[id]', params: { id: latest.id } })} />
      <Action label="Retake" hint={`Retake ${name}`} onPress={() => testPage(code)} />
      <IconAction icon={History} hint={`History of ${name}, ${attempts} ${attempts === 1 ? 'attempt' : 'attempts'}`} onPress={() => router.push({ pathname: '/practice/history/[code]', params: { code } })} />
    </CoverCard>
  );
}

/** A test not open yet: its questions are still being checked, or it is for the school's students. */
export function LockedTestCard({ test, name }: { test: CatalogTest; name: string }) {
  const students = !!test.enrolled_only;
  const checked = test.questions ? Math.min(1, test.approved / test.questions) : 0;
  const line = students ? 'For SATMAKON students' : `${test.approved} of ${test.questions} questions checked`;
  return (
    <CoverCard cover={coverOf(test.code)} name={name} line={line} locked chip={{ text: 'Locked', tone: 'locked', icon: Lock }} progress={students ? undefined : checked} label={`${name}, locked, ${line}`}>
      <Reason text={students ? 'Enrol at SATMAKON to open it' : 'Opens once every question is checked'} />
    </CoverCard>
  );
}

export function TestCardSkeleton() {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }} aria-hidden>
      <View style={{ aspectRatio: 16 / 9, backgroundColor: colors.surface2 }} />
      <View style={{ padding: 12 }}>
        <Skeleton height={44} radius={12} />
      </View>
    </View>
  );
}
