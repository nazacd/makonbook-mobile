import { Image, type ImageSource } from 'expo-image';
import { router, useNavigation } from 'expo-router';
import { ArrowLeft, Award, BookOpen, MessageSquare, Moon, Sigma, Sun, Swords, Trophy, Users, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Text as RNText } from '@/components/Text';
import { fonts } from '@/design/typography';
import { useArenaMe, useChats, type ArenaBot, type ArenaCard, type ArenaMatch, type ArenaSeat, type Subject } from '@/lib/api/arena';
import { apiUrl } from '@/lib/api/client';
import { serverNow } from '@/lib/arena/stream';

import { arenaFonts, useArena } from './theme';

// The Arena's small parts, in its own look (components/arena/theme; the web's
// screens/arena/parts and its ".ar-*" styles). Everything an Arena screen is
// built from is here, so the screens share one look: square corners (6 to 10),
// hairlines, serif titles and figures, mono clocks.
//
// Text: `AText` is the Arena's text (Nunito, its ink); `Serif` its titles and
// figures; `Mono` its clocks. Arena screens use these, never the app's <Text>
// with a variant or a colour class: those follow the app's theme, and the
// Arena has its own (dark unless set to light, whatever the app's).

// --- Text ---

type ATextProps = { children: ReactNode; size?: number; weight?: 'medium' | 'semiBold' | 'bold' | 'extraBold'; color?: string; soft?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number; center?: boolean; accessibilityRole?: 'header' | 'text' };

/** The Arena's text: Nunito in its ink (or `soft`, its quieter grey). */
export function AText({ children, size = 14, weight = 'medium', color, soft = false, style, numberOfLines, center, accessibilityRole }: ATextProps) {
  const { c } = useArena();
  return (
    <RNText numberOfLines={numberOfLines} accessibilityRole={accessibilityRole} maxFontSizeMultiplier={1.4} style={[{ fontFamily: fonts[weight], fontSize: size, lineHeight: Math.round(size * 1.4), color: color ?? (soft ? c.soft : c.ink), textAlign: center ? 'center' : undefined }, style]}>
      {children}
    </RNText>
  );
}

/** Titles and figures: Newsreader. */
export function Serif({ children, size = 34, color, style, numberOfLines }: { children: ReactNode; size?: number; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const { c } = useArena();
  return (
    <RNText numberOfLines={numberOfLines} maxFontSizeMultiplier={1.2} style={[{ fontFamily: arenaFonts.serif, fontSize: size, lineHeight: Math.round(size * 1.18), letterSpacing: size >= 24 ? -0.4 : 0, color: color ?? c.ink, fontVariant: ['lining-nums', 'tabular-nums'] }, style]}>
      {children}
    </RNText>
  );
}

/** Clocks and codes: JetBrains Mono. */
export function Mono({ children, size = 15, color, bold = false, style }: { children: ReactNode; size?: number; color?: string; bold?: boolean; style?: StyleProp<TextStyle> }) {
  const { c } = useArena();
  return (
    <RNText allowFontScaling={false} style={[{ fontFamily: bold ? arenaFonts.monoBold : arenaFonts.mono, fontSize: size, lineHeight: Math.round(size * 1.3), color: color ?? c.ink, fontVariant: ['tabular-nums'] }, style]}>
      {children}
    </RNText>
  );
}

/** A screen's title, with a line under it. */
export function SerifTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <View style={{ marginBottom: 20 }} accessibilityRole="header">
      <Serif size={34}>{children}</Serif>
      {!!sub && (
        <AText soft style={{ marginTop: 4 }}>
          {sub}
        </AText>
      )}
    </View>
  );
}

/** A small heading in capitals over a block. */
export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { c } = useArena();
  return (
    <RNText maxFontSizeMultiplier={1.3} style={[{ fontFamily: fonts.bold, fontSize: 11, lineHeight: 16, letterSpacing: 0.9, color: c.soft, textTransform: 'uppercase' }, style]}>
      {children}
    </RNText>
  );
}

/** A little line of muted text, for loading and empty states. */
export function Muted({ children }: { children: ReactNode }) {
  return (
    <View style={{ paddingVertical: 36 }}>
      <AText soft center>
        {children}
      </AText>
    </View>
  );
}

// --- Buttons, rows, cards, fields ---

/** The Arena's button: 48 tall, hairline; `solid` is the one main action (SATMAKON purple). */
export function ArBtn({ label, onPress, solid = false, danger = false, disabled = false, busy = false, icon: I, small = false, style, accessibilityLabel }: { label: string; onPress: () => void; solid?: boolean; danger?: boolean; disabled?: boolean; busy?: boolean; icon?: LucideIcon; small?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }) {
  const { c } = useArena();
  const off = disabled || busy;
  const ink = off ? c.soft : solid ? c.white : danger ? c.red : c.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: off, busy }}
      style={({ pressed }) => [
        { height: small ? 40 : 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: small ? 14 : 20, borderRadius: 8, borderWidth: 1, borderColor: solid && !off ? c.brandFill : c.line, backgroundColor: off ? (solid ? c.surface2 : 'transparent') : solid ? c.brandFill : pressed ? c.surface2 : 'transparent', opacity: pressed && solid ? 0.88 : 1 },
        style,
      ]}>
      {I && <I size={small ? 15 : 17} strokeWidth={1.75} color={ink} />}
      <RNText maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: small ? 13 : 15, color: ink }}>
        {busy ? `${label}…` : label}
      </RNText>
    </Pressable>
  );
}

/** A square icon button (36), for bars. */
export function ArIconBtn({ icon: I, label, onPress, color }: { icon: LucideIcon; label: string; onPress: () => void; color?: string }) {
  const { c } = useArena();
  return (
    <Pressable onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surface2 : 'transparent' })}>
      <I size={18} strokeWidth={1.75} color={color ?? c.soft} />
    </Pressable>
  );
}

/** A block with a hairline around it. */
export function ArCard({ children, style, pad = 16 }: { children: ReactNode; style?: StyleProp<ViewStyle>; pad?: number }) {
  const { c } = useArena();
  return <View style={[{ borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, padding: pad }, style]}>{children}</View>;
}

/** A row that can be pressed: a list's line. */
export function ArRow({ children, onPress, style, accessibilityLabel }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }) {
  const { c } = useArena();
  if (!onPress) return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 8, paddingVertical: 8 }, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 6, backgroundColor: pressed ? c.surface2 : 'transparent' }, style]}>
      {children}
    </Pressable>
  );
}

/** A hairline between rows. */
export function ArLine({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useArena();
  return <View style={[{ height: 1, backgroundColor: c.line }, style]} />;
}

/** Square segments: the chosen one in SATMAKON purple. */
export function Seg<T extends string | number>({ value, options, onChange, label, small = false, style }: { value: T; options: { value: T; label: string; icon?: LucideIcon }[]; onChange: (v: T) => void; label: string; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useArena();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[{ flexDirection: 'row', height: small ? 36 : 44, borderRadius: 6, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        const I = o.icon;
        return (
          <Pressable key={String(o.value)} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o.label} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8, backgroundColor: on ? c.brandFill : 'transparent' }}>
            {I && <I size={15} strokeWidth={1.75} color={on ? c.white : c.soft} />}
            <RNText maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: small ? 13 : 14, color: on ? c.white : c.soft }}>
              {o.label}
            </RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** An on/off switch, with its label beside it. */
export function ArSwitch({ on, onChange, label, children }: { on: boolean; onChange: (v: boolean) => void; label: string; children?: ReactNode }) {
  const { c } = useArena();
  return (
    <Pressable onPress={() => onChange(!on)} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
      <View style={{ width: 36, height: 20, borderRadius: 10, backgroundColor: on ? c.brandFill : c.line, justifyContent: 'center' }}>
        <View style={{ width: 16, height: 16, borderRadius: 8, marginLeft: on ? 18 : 2, backgroundColor: on ? c.white : c.canvas }} />
      </View>
      {children}
    </Pressable>
  );
}

// --- People ---

function initials(name: string): string {
  const words = name
    .replace(/^@/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words[1]?.[0] ?? '')).toUpperCase();
}

/** A square avatar: the photo, else initials (a bot's too: its tag beside the name says what it is, once). */
export function ArenaAvatar({ player, bot, size = 32, ring = false }: { player?: ArenaCard | null; bot?: ArenaBot | null; size?: number; /** A green outline: online. */ ring?: boolean }) {
  const { c } = useArena();
  const box = { width: size, height: size, borderRadius: Math.max(4, Math.round(size * 0.19)), borderWidth: ring ? 1.5 : 0, borderColor: c.green };
  const photo = apiUrl(player?.photo_url ?? null);
  if (photo) return <Image source={{ uri: photo }} style={box} contentFit="cover" aria-hidden />;
  const name = player?.name ?? bot?.name;
  return (
    <View aria-hidden style={[box, { alignItems: 'center', justifyContent: 'center', backgroundColor: c.brandPale }]}>
      <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: size * 0.4, color: c.brand }}>
        {name ? initials(name) : '?'}
      </RNText>
    </View>
  );
}

function Badge({ text, bg, ink, small }: { text: string; bg: string; ink: string; small: boolean }) {
  return (
    <View style={{ borderRadius: 4, paddingHorizontal: small ? 4 : 6, backgroundColor: bg }}>
      <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: small ? 9 : 10, lineHeight: small ? 15 : 18, letterSpacing: 0.6, color: ink }}>
        {text}
      </RNText>
    </View>
  );
}

/** "Teacher", wherever a teacher shows. */
export function TeacherBadge({ small = false }: { small?: boolean }) {
  const { c } = useArena();
  return <Badge text="TEACHER" bg={c.goldPale} ink={c.gold} small={small} />;
}

export function BotBadge({ small = false }: { small?: boolean }) {
  const { c } = useArena();
  return <Badge text="BOT" bg={c.surface2} ink={c.soft} small={small} />;
}

/** A seat's name. */
export function seatName(s: Pick<ArenaSeat, 'player' | 'bot'>): string {
  return s.player?.name ?? s.bot?.name ?? 'A former player';
}

/** A name with its badge (teacher, bot). */
export function NameLine({ player, bot, size = 14, weight = 'semiBold', small = false, color }: { player?: ArenaCard | null; bot?: ArenaBot | null; size?: number; weight?: 'medium' | 'semiBold' | 'bold'; small?: boolean; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      <AText size={size} weight={weight} numberOfLines={1} color={color} style={{ flexShrink: 1 }}>
        {player?.name ?? bot?.name ?? 'A former player'}
      </AText>
      {player?.teacher && <TeacherBadge small={small} />}
      {!!bot && <BotBadge small={small} />}
    </View>
  );
}

// --- Tiers, subjects, facts ---

const TIERS: Record<string, ImageSource> = {
  bronze: require('../../../assets/images/arena/tiers/bronze.webp'),
  silver: require('../../../assets/images/arena/tiers/silver.webp'),
  gold: require('../../../assets/images/arena/tiers/gold.webp'),
  platinum: require('../../../assets/images/arena/tiers/platinum.webp'),
  diamond: require('../../../assets/images/arena/tiers/diamond.webp'),
  master: require('../../../assets/images/arena/tiers/master.webp'),
};

/** A tier's emblem. */
export function TierEmblem({ tier, size = 24 }: { tier: string; size?: number }) {
  return <Image source={TIERS[tier] ?? TIERS.silver!} style={{ width: size, height: size }} contentFit="contain" aria-hidden />;
}

/** A tier: its emblem and its name. */
export function TierPill({ tier, emblem = 18 }: { tier: string; emblem?: number }) {
  const { c } = useArena();
  const tone: Record<string, [string, string]> = { bronze: [c.redPale, c.red], silver: [c.surface2, c.soft], gold: [c.goldPale, c.gold], platinum: [c.bluePale, c.blue], diamond: [c.brandPale, c.brand], master: [c.greenPale, c.green] };
  const [bg, ink] = tone[tier] ?? tone.silver!;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 4, paddingVertical: 2, paddingRight: 8, paddingLeft: emblem > 0 ? 4 : 8, backgroundColor: bg, alignSelf: 'flex-start' }}>
      {emblem > 0 && <TierEmblem tier={tier} size={emblem} />}
      <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 11, lineHeight: 18, letterSpacing: 0.9, color: ink }}>
        {tier.toUpperCase()}
      </RNText>
    </View>
  );
}

export function SubjectIcon({ subject, size = 16, color }: { subject: Subject; size?: number; color?: string }) {
  const { c } = useArena();
  const I = subject === 'math' ? Sigma : BookOpen;
  return <I size={size} strokeWidth={1.75} color={color ?? c.soft} />;
}

/** A line of facts, side by side with a gap between them (no separators). */
export function Facts({ items, size = 13 }: { items: (string | null | false | undefined)[]; size?: number }) {
  const shown = items.filter((x): x is string => !!x);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
      {shown.map((x, i) => (
        <AText key={i} soft size={size}>
          {x}
        </AText>
      ))}
    </View>
  );
}

/** A match's settings in words: "Math Blitz, best of 3, 4 topics". */
export function settingsText(r: { subject: Subject; format: string; questions?: number; seconds?: number; best_of: number; topics?: string[] }): string {
  const subject = r.subject === 'math' ? 'Math' : 'English';
  const what = r.format === 'custom' ? `${subject}, ${r.questions} questions of ${r.seconds} s` : `${subject} ${r.format[0]!.toUpperCase()}${r.format.slice(1)}`;
  return [what, r.best_of === 3 && 'best of 3', !!r.topics?.length && `${r.topics.length} ${r.topics.length === 1 ? 'topic' : 'topics'}`].filter(Boolean).join(', ');
}

/** A match's kind in words, or null when nothing needs saying: a match against a bot says so by the tag beside the bot's name, nowhere else. */
export function kindLabel(kind: ArenaMatch['kind']): string | null {
  return { ranked: 'Ranked', casual: 'Casual', bot: null, friendly: 'Friendly', cup: 'Cup' }[kind];
}

// --- Pictures ---

/**
 * The Arena's own pictures (the web's public/arena), made for it in its
 * night palette: dark, with SATMAKON purple light. They stay dark in the
 * light theme too, as framed cards with white type over them. The web also
 * has loops of three of them; the phone shows the stills (nothing animates
 * without end).
 */
export const ART = {
  lobby: require('../../../assets/images/arena/lobby.webp'),
  cups: require('../../../assets/images/arena/cups.webp'),
  live: require('../../../assets/images/arena/live.webp'),
  rooms: require('../../../assets/images/arena/rooms.webp'),
  bots: require('../../../assets/images/arena/bots.webp'),
  ranks: require('../../../assets/images/arena/ranks.webp'),
  friends: require('../../../assets/images/arena/friends.webp'),
  chat: require('../../../assets/images/arena/chat.webp'),
  win: require('../../../assets/images/arena/win.webp'),
  again: require('../../../assets/images/arena/again.webp'),
} as const satisfies Record<string, ImageSource>;

/** A screen's head as a picture card: the art behind, the title and a line over its dark left side, and whatever else goes there. White type in both themes. */
export function ArtBanner({ art, title, sub, children, minHeight = 150, onPress, accessibilityLabel }: { art: ImageSource; title?: string; sub?: string; children?: ReactNode; minHeight?: number; onPress?: () => void; accessibilityLabel?: string }) {
  const body = (
    <View style={{ minHeight, borderRadius: 10, overflow: 'hidden', backgroundColor: '#120c1d', justifyContent: 'flex-end' }}>
      <Image source={art} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" contentPosition={{ left: '75%', top: '50%' }} aria-hidden />
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#0d0816" stopOpacity={0.92} />
            <Stop offset="0.55" stopColor="#0d0816" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#0d0816" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#fade)" />
      </Svg>
      <View style={{ padding: 18 }}>
        {!!title && (
          <Serif size={30} color="#ffffff">
            {title}
          </Serif>
        )}
        {!!sub && (
          <AText size={14} color="rgba(255,255,255,0.78)" style={{ marginTop: 4, maxWidth: 260 }}>
            {sub}
          </AText>
        )}
        {children}
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      {body}
    </Pressable>
  );
}

// --- Time ---

/** Time left until an instant on the server's clock, in ms, ticking. */
export function useTimeLeft(endsAt: string | null | undefined): number {
  const target = endsAt ? Date.parse(endsAt) : NaN;
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    const t = setInterval(() => setNow(serverNow()), 100);
    return () => clearInterval(t);
  }, [target]);
  return Number.isFinite(target) ? Math.max(0, target - now) : 0;
}

/** Time since an instant, in s, ticking. */
export function useElapsed(since: string | null | undefined): number {
  const start = since ? Date.parse(since) : NaN;
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!Number.isFinite(start)) return;
    const t = setInterval(() => setNow(serverNow()), 500);
    return () => clearInterval(t);
  }, [start]);
  return Number.isFinite(start) ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const pad2 = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The duel's clock: a ring that empties, the seconds inside. Red in the last five seconds. */
export function ClockRing({ leftMs, totalMs, size = 56 }: { leftMs: number; totalMs: number; size?: number }) {
  const { c } = useArena();
  const r = size / 2 - 3;
  const round = 2 * Math.PI * r;
  const f = totalMs > 0 ? Math.max(0, Math.min(1, leftMs / totalMs)) : 0;
  const secs = Math.ceil(leftMs / 1000);
  const urgent = leftMs <= 5000 && leftMs > 0;
  return (
    <View style={{ width: size, height: size }} accessibilityRole="timer" accessibilityLabel={`${secs} seconds left`}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }} aria-hidden>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c.line} strokeWidth={2.5} />
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={urgent ? c.red : c.brand} strokeWidth={2.5} strokeDasharray={round} strokeDashoffset={round * (1 - f)} strokeLinecap="round" />
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Mono size={15} bold color={urgent ? c.red : c.ink}>
          {secs}
        </Mono>
      </View>
    </View>
  );
}

// --- The frame ---

export type ArenaTab = 'play' | 'cups' | 'friends' | 'chat' | 'ranks';

const TABS: { key: ArenaTab; href: '/arena' | '/arena/cups' | '/arena/friends' | '/arena/chat' | '/arena/ranks'; label: string; icon: LucideIcon }[] = [
  { key: 'play', href: '/arena', label: 'Play', icon: Swords },
  { key: 'cups', href: '/arena/cups', label: 'Cups', icon: Award },
  { key: 'friends', href: '/arena/friends', label: 'Friends', icon: Users },
  { key: 'chat', href: '/arena/chat', label: 'Chat', icon: MessageSquare },
  { key: 'ranks', href: '/arena/ranks', label: 'Ranks', icon: Trophy },
];

/**
 * Leaves the Arena for where it was opened from: the Arena is one entry in
 * the app's stack with a stack of its own inside, and this takes the whole
 * entry away, however deep its own stack is.
 */
export function useLeaveArena(): () => void {
  const navigation = useNavigation();
  return () => {
    const outer = navigation.getParent();
    if (outer?.canGoBack()) outer.goBack();
    else router.replace('/');
  };
}

/** Back to the lobby with nothing above it: after a match, from a dead end. */
export function toLobby(): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/arena');
}

/** The bottom bar's height over the safe area. */
export const ARENA_TABS_HEIGHT = 60;

/**
 * An Arena screen inside its frame: the top bar (back, the wordmark, the
 * theme, the player), the content, and with `tab` the Arena's bottom tabs
 * (Play, Cups, Friends, Chat, Ranks; Live is inside Play). A screen reached
 * from a tab gives `title` instead: its bar has the title and goes back.
 * The match screens (duel, search, result, watch) use no frame at all.
 *
 * `scroll={false}` hands the content the whole space between the bars (a
 * chat, with its own list and message box).
 */
export function ArenaPage({ tab, title, children, scroll = true, refreshing, onRefresh, right, footer }: { tab?: ArenaTab; title?: string; children: ReactNode; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; /** In the top bar, before the player. */ right?: ReactNode; /** Pinned under the content, over the tabs. */ footer?: ReactNode }) {
  const { c, theme, setTheme } = useArena();
  const insets = useSafeAreaInsets();
  const me = useArenaMe().data;
  const leave = useLeaveArena();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <View style={{ paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.canvas }}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 }}>
          <ArIconBtn icon={ArrowLeft} label={title ? 'Back' : 'Back to SATMAKON'} onPress={() => (!title ? leave() : router.canGoBack() ? router.back() : toLobby())} />
          {title ? (
            <AText size={17} weight="bold" numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">
              {title}
            </AText>
          ) : (
            <View style={{ flex: 1, flexDirection: 'row' }} accessibilityRole="header" accessible accessibilityLabel="Arena">
              <Serif size={22}>Arena</Serif>
              <Serif size={22} color={c.brand}>
                .
              </Serif>
            </View>
          )}
          {right}
          {!title && <ArIconBtn icon={theme === 'dark' ? Sun : Moon} label={theme === 'dark' ? 'Light theme' : 'Dark theme'} onPress={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />}
          {!title && me && (
            <Pressable onPress={() => router.push({ pathname: '/arena/players/[id]', params: { id: 'me' } })} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${me.player.name}, your Arena page`} style={{ padding: 4 }}>
              <ArenaAvatar player={me.player} size={32} />
            </Pressable>
          )}
        </View>
      </View>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: (tab ? 28 : insets.bottom + 28) + (footer ? 8 : 0) }}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.soft} colors={[c.brandFill]} progressBackgroundColor={c.surface} /> : undefined}>
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
      {footer}
      {tab && <ArenaTabs at={tab} />}
    </View>
  );
}

function ArenaTabs({ at }: { at: ArenaTab }) {
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  const unread = (useChats().data ?? []).reduce((n, chat) => n + (chat.channel === 'global' ? 0 : chat.unread), 0);
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', height: ARENA_TABS_HEIGHT + insets.bottom, paddingBottom: insets.bottom, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.canvas }}>
      {TABS.map((t) => {
        const on = t.key === at;
        const I = t.icon;
        return (
          <Pressable key={t.key} onPress={() => !on && router.replace(t.href)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.key === 'chat' && unread ? `${t.label}, ${unread} unread` : t.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            {on && <View style={{ position: 'absolute', top: 0, width: 28, height: 2, backgroundColor: c.brand }} />}
            <View>
              <I size={19} strokeWidth={1.75} color={on ? c.brand : c.soft} />
              {t.key === 'chat' && unread > 0 && (
                <View style={{ position: 'absolute', top: -6, right: -10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: c.brandFill }}>
                  <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 10, color: c.white }}>
                    {unread > 9 ? '9+' : unread}
                  </RNText>
                </View>
              )}
            </View>
            <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 11, color: on ? c.brand : c.soft }}>
              {t.label}
            </RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "Connection problem", while the Arena's stream is down. */
export function StreamNotice() {
  const { c, stream } = useArena();
  if (stream !== 'down') return null;
  return (
    <View style={{ borderRadius: 6, backgroundColor: c.redPale, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12 }} accessibilityRole="alert">
      <AText size={13} color={c.red} weight="semiBold">
        Connection problem. Trying again…
      </AText>
    </View>
  );
}
