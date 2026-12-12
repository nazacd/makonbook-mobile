import { router } from 'expo-router';
import { Search, X, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, isValidElement, useEffect, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text as RNText } from '@/components/Text';
import { fonts } from '@/design/typography';
import type { ArenaBot, ArenaCard } from '@/lib/api/arena';

import { ArenaAvatar, ArLine, AText, Label, Mono, NameLine } from '../parts';
import { ArField } from '../sheet';
import { useArena } from '../theme';

// What the Arena's social screens share (Friends, Play a friend, a player's
// page, the leaderboard, Live): a row's small buttons, a search box, a
// section of rows between hairlines, a person's row.

/** To a player's page. */
export function openPlayer(id: number | 'me'): void {
  router.push({ pathname: '/arena/players/[id]', params: { id: String(id) } });
}

/** What was typed, a moment after the typing stops; and a way to set it at once (clearing a search). */
export function useSettled(text: string, ms = 300): [string, (q: string) => void] {
  const [settled, setSettled] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSettled(text.trim()), ms);
    return () => clearTimeout(t);
  }, [text, ms]);
  return [settled, setSettled];
}

/** Pull to refresh that shows only for a pull: the Arena's lists also refetch by themselves every few seconds. */
export function usePull(refetch: () => Promise<unknown>): [boolean, () => void] {
  const [pulling, setPulling] = useState(false);
  const pull = () => {
    setPulling(true);
    refetch()
      .catch(() => {})
      .then(() => setPulling(false));
  };
  return [pulling, pull];
}

/**
 * A row's button: the Arena's small button (40 tall), reaching 48 for the
 * finger. `solid` is the row's main action, `tone` colours a quiet one
 * (green for "Friends").
 */
export function RowBtn({ label, onPress, icon: I, solid = false, tone, disabled = false, busy = false, accessibilityLabel, style }: { label: string; onPress: () => void; icon?: LucideIcon; solid?: boolean; tone?: string; disabled?: boolean; busy?: boolean; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useArena();
  const off = disabled || busy;
  const ink = off ? c.soft : solid ? c.white : (tone ?? c.ink);
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: off, busy }}
      style={({ pressed }) => [{ height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: solid && !off ? c.brandFill : c.line, backgroundColor: off ? (solid ? c.surface2 : 'transparent') : solid ? c.brandFill : pressed ? c.surface2 : 'transparent', opacity: pressed && solid ? 0.88 : 1 }, style]}>
      {I && <I size={15} strokeWidth={1.75} color={ink} />}
      <RNText maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: 13, color: ink }}>
        {label}
      </RNText>
    </Pressable>
  );
}

/** A row's icon button, with a hairline around it. */
export function SquareBtn({ icon: I, label, onPress, disabled = false, tone }: { icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean; tone?: string }) {
  const { c } = useArena();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 8, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surface2 : 'transparent', opacity: disabled ? 0.5 : 1 })}>
      <I size={16} strokeWidth={1.75} color={disabled ? c.soft : (tone ?? c.ink)} />
    </Pressable>
  );
}

/** A search box: the glass, the field, a cross once something is typed. */
export function SearchField({ value, onChange, placeholder, label, style }: { value: string; onChange: (t: string) => void; placeholder: string; label: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useArena();
  return (
    <View style={[{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, borderRadius: 6, borderWidth: 1, borderColor: c.line, backgroundColor: c.canvas }, style]}>
      <Search size={16} strokeWidth={1.75} color={c.soft} />
      <ArField value={value} onChangeText={onChange} placeholder={placeholder} accessibilityLabel={label} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={{ flex: 1, minHeight: 42, borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0, fontSize: 14 }} />
      {value.length > 0 && (
        <Pressable onPress={() => onChange('')} hitSlop={6} accessibilityRole="button" accessibilityLabel="Clear the search" style={{ width: 40, height: 42, alignItems: 'center', justifyContent: 'center' }}>
          <X size={15} strokeWidth={1.75} color={c.soft} />
        </Pressable>
      )}
    </View>
  );
}

/** Rows between two hairlines, a hairline between each. */
export function Lines({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useArena();
  const rows = Children.toArray(children);
  return (
    <View style={[{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line }, style]}>
      {rows.map((row, i) => (
        <Fragment key={isValidElement(row) && row.key != null ? row.key : i}>
          {i > 0 && <ArLine />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

/** A small heading over its rows. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 28 }}>
      <View accessibilityRole="header">
        <Label style={{ marginBottom: 6 }}>{title}</Label>
      </View>
      {children}
    </View>
  );
}

/** A line of soft text in a list's place: nothing there. */
export function Nothing({ children }: { children: ReactNode }) {
  const { c } = useArena();
  return (
    <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, paddingVertical: 16 }}>
      <AText soft size={13}>
        {children}
      </AText>
    </View>
  );
}

/** A line under a control: what the server refused (red), or a quiet remark. */
export function Note({ children, tone = 'red', style }: { children: ReactNode; tone?: 'red' | 'soft' | 'green'; style?: StyleProp<ViewStyle> }) {
  const { c } = useArena();
  return (
    <View style={[{ marginTop: 8 }, style]} accessibilityRole={tone === 'red' ? 'alert' : undefined}>
      <AText size={13} color={tone === 'red' ? c.red : tone === 'green' ? c.green : c.soft}>
        {children}
      </AText>
    </View>
  );
}

/**
 * A person's row: the picture (outlined in green while online), the name with
 * its badge and a line under it, opening their page; the row's buttons after.
 */
export function PersonRow({ player, bot, online = false, sub, mono = false, link = true, children }: { player?: ArenaCard | null; bot?: ArenaBot | null; online?: boolean; sub?: string; /** The line under the name in the mono face: ratings. */ mono?: boolean; /** Opens the player's page. */ link?: boolean; children?: ReactNode }) {
  const { c } = useArena();
  const name = player?.name ?? bot?.name ?? 'A former player';
  const body = (
    <>
      <ArenaAvatar player={player} bot={bot} size={36} ring={online} />
      <View style={{ flex: 1 }}>
        <NameLine player={player} bot={bot} small />
        {!!sub &&
          (mono ? (
            <Mono size={11} color={c.soft}>
              {sub}
            </Mono>
          ) : (
            <AText soft size={12} numberOfLines={1}>
              {sub}
            </AText>
          ))}
      </View>
    </>
  );
  const said = [name, player?.teacher && 'teacher', online && 'online', sub].filter(Boolean).join(', ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 60 }}>
      {link && player ? (
        <Pressable onPress={() => openPlayer(player.id)} accessibilityRole="button" accessibilityLabel={`${said}. Open their page`} style={({ pressed }) => ({ flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
          {body}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={said} style={{ flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
          {body}
        </View>
      )}
      {children}
    </View>
  );
}

/** Pull to refresh in the Arena's colours, for a screen that scrolls a list of its own. */
export function ArRefresh({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  const { c } = useArena();
  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.soft} colors={[c.brandFill]} progressBackgroundColor={c.surface} />;
}
