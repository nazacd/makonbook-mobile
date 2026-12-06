import { router } from 'expo-router';
import { Check, Flower2, Grid3x3, Image as ImageIcon, LampDesk, Lightbulb, Lock, Palette, Trophy, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Mako, type Emotion } from '@/components/mascot/Mako';
import { RoomScene, RoomThumb, SHELF_ROOM, type ShelfTrophy } from '@/components/room/Scene';
import type { RoomSlot } from '@/components/room/items';
import { ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors, useScheme } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { describeError } from '@/lib/api/errors';
import { useGamification, xp } from '@/lib/api/gamification';
import { equippedOf, newItems, useEquip, useRoom, useSeenRoom, type Room, type RoomItem } from '@/lib/api/room';
import { iconOf } from '@/lib/gamification/catalogue';
import { LINES, say } from '@/lib/mako';
import { useSeason } from '@/lib/season';

// Mako's room (the API's spec 28; the web's "/room"): the room drawn with
// what is placed in it and Mako on the rug, and under it a picker with a tab
// for each part. Pressing an unlocked item places it at once (saved to the
// server, put back if that fails); pressing a locked one shows it in the room
// for a moment, with what it takes. Mako says what is nearest to opening and
// reacts to what is done. Everything is for show: nothing changes a score.

const SLOT_ICON: Record<RoomSlot, LucideIcon> = { wallpaper: Palette, art: ImageIcon, rug: Grid3x3, desk: LampDesk, corner: Lightbulb, plant: Flower2 };
const PREVIEW_MS = 2800;
const LINE_MS = 3600;

export default function RoomScreen() {
  const colors = useColors();
  const room = useRoom();
  if (room.data) return <Loaded room={room.data} />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ flexGrow: 1, padding: 16, justifyContent: room.isError ? 'center' : 'flex-start' }}>
      {room.isPending ? <Skeleton height={360} radius={24} /> : <ErrorState title="The room didn’t load" message={describeError(room.error)} onRetry={() => void room.refetch()} retrying={room.isFetching} />}
    </ScrollView>
  );
}

/** What Mako says when nothing else is going on: the item nearest to opening. */
function hint(room: Room): string {
  const locked = room.slots.flatMap((s) => s.items).filter((i) => !i.unlocked && i.requirement);
  if (locked.length === 0) return 'Everything in here, you earned. I love this room.';
  const next = locked.reduce((a, b) => (b.requirement!.progress / b.requirement!.target > a.requirement!.progress / a.requirement!.target ? b : a));
  const r = next.requirement!;
  return `Next for the room: ${next.name}. ${r.label} (${xp(r.progress)} of ${xp(r.target)}).`;
}

/** What he says when there are new things: their names, or how many when there are a lot. */
function welcome(room: Room, fresh: Set<string>): string {
  const names = room.slots
    .flatMap((s) => s.items)
    .filter((i) => fresh.has(i.code))
    .map((i) => i.name);
  return names.length > 3 ? `${names.length} new things for the room. Look for the New tags and try them on.` : `New for the room: ${names.join(', ')}. Try ${names.length === 1 ? 'it' : 'them'} on.`;
}

function Loaded({ room }: { room: Room }) {
  const colors = useColors();
  const night = useScheme() === 'dark';
  const { season } = useSeason();
  const g = useGamification().data;
  const equip = useEquip();
  const seen = useSeenRoom();
  const [tab, setTab] = useState<RoomSlot>(() => room.slots.find((s) => s.items.some((i) => i.is_new))?.key ?? 'wallpaper');
  // The items that were new when the room opened: tagged until it is left.
  const [fresh] = useState(() => new Set(newItems(room).map((i) => i.code)));
  const [preview, setPreview] = useState<{ slot: RoomSlot; item: RoomItem } | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [emotion, setEmotion] = useState<Emotion>('idle');
  const [width, setWidth] = useState(0);
  const timers = useRef<{ preview?: ReturnType<typeof setTimeout>; line?: ReturnType<typeof setTimeout>; mood?: ReturnType<typeof setTimeout> }>({});

  // Mako takes a pose for a moment, then stands as he was.
  const pose = (e: Emotion, ms: number) => {
    clearTimeout(timers.current.mood);
    setEmotion(e);
    timers.current.mood = setTimeout(() => setEmotion('idle'), ms);
  };
  const speak = (text: string, ms = LINE_MS) => {
    clearTimeout(timers.current.line);
    setLine(text);
    timers.current.line = setTimeout(() => setLine(null), ms);
  };

  // A moment after the room is up: a hello, or a celebration of what is new
  // (which is then marked as shown).
  const markSeen = seen.mutate;
  useEffect(() => {
    const held = timers.current;
    const t = setTimeout(() => {
      if (fresh.size > 0) {
        setEmotion('celebrate');
        haptics.success();
        markSeen();
      } else setEmotion('greet');
      held.mood = setTimeout(() => setEmotion('idle'), fresh.size > 0 ? 2400 : 1800);
    }, 500);
    return () => {
      clearTimeout(t);
      clearTimeout(held.preview);
      clearTimeout(held.line);
      clearTimeout(held.mood);
    };
  }, [fresh, markSeen]);

  const placed = equippedOf(room);
  const shown = preview ? { ...placed, [preview.slot]: preview.item.code } : placed;
  const slot = room.slots.find((s) => s.key === tab) ?? room.slots[0]!;
  const earned = (g?.achievements ?? []).filter((a) => a.unlocked_at).sort((a, b) => a.unlocked_at!.localeCompare(b.unlocked_at!));
  const trophies: ShelfTrophy[] = earned.slice(-SHELF_ROOM).map((a) => ({ code: a.code, title: a.title, icon: iconOf(a.code) }));

  const pick = (item: RoomItem) => {
    clearTimeout(timers.current.preview);
    if (!item.unlocked) {
      // A look at it in the room, then back.
      setPreview({ slot: slot.key, item });
      timers.current.preview = setTimeout(() => setPreview(null), PREVIEW_MS);
      pose('thinking', 1800);
      const r = item.requirement;
      speak(r ? `Not ours yet. ${r.label}: ${xp(r.progress)} of ${xp(r.target)} so far.` : 'Not ours yet.');
      return;
    }
    setPreview(null);
    if (item.equipped) {
      pose('happy', 900);
      return;
    }
    haptics.selection();
    // Something new placed for the first time gets a little more.
    pose(fresh.has(item.code) ? 'love' : 'happy', 1500);
    speak(fresh.has(item.code) ? `${item.name}! We earned that one.` : `${item.name}. Nice choice.`, 2400);
    equip.mutate(
      { slot: slot.key, item: item.code },
      {
        onError: () => {
          haptics.error();
          pose('worried', 1800);
          speak('That didn’t save. Try it again in a moment.');
        },
      },
    );
  };

  const says = line ?? (fresh.size > 0 ? welcome(room, fresh) : hint(room));
  const stats: { label: string; value: string; of?: string; to?: '/progress' }[] = [{ label: 'Level', value: String(room.level) }, { label: 'Items', value: String(room.items_unlocked), of: `/${room.items_total}` }, ...(g ? [{ label: 'Trophies', value: String(earned.length), of: `/${g.achievements.length}`, to: '/progress' as const }] : [])];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        Levels, streaks, words and quests open new things for it. It’s only for show: no score changes.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {stats.map((s) => {
          const inner = (
            <>
              <Text variant="caption" numberOfLines={1} style={{ color: colors.ink3 }}>
                {s.label}
              </Text>
              <Text variant="title3" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                {s.value}
                {s.of && (
                  <Text variant="footnote" weight="semiBold" style={{ color: colors.ink3 }}>
                    {s.of}
                  </Text>
                )}
              </Text>
            </>
          );
          const box = { flex: 1, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 8 } as const;
          return s.to ? (
            <Tappable key={s.label} onPress={() => router.push(s.to!)} radius={14} style={{ flex: 1 }} surfaceStyle={{ ...box, flex: undefined }} accessibilityRole="button" accessibilityLabel={`${s.label}: ${s.value}${s.of ? ` of ${s.of.slice(1)}` : ''}. See every achievement`}>
              {inner}
            </Tappable>
          ) : (
            <View key={s.label} accessible accessibilityLabel={`${s.label}: ${s.value}${s.of ? ` of ${s.of.slice(1)}` : ''}`} style={box}>
              {inner}
            </View>
          );
        })}
      </View>

      {/* The room, and Mako in it. */}
      <View style={{ borderRadius: 24, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' }}>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel="Mako’s room">
          <RoomScene equipped={shown} season={season ?? 'autumn'} trophies={trophies} night={night} />
          {width > 0 && (
            <Pressable
              onPress={() => {
                pose('happy', 1700);
                speak(say(LINES.poke), 2600);
              }}
              accessibilityRole="button"
              accessibilityLabel="Mako the panda"
              accessibilityHint="Press to say hi"
              // On the rug: where the web stands him, by the stage's own measure.
              style={{ position: 'absolute', left: width * 0.41, bottom: (width * 0.625 * 7) / 100 }}>
              <Mako emotion={emotion} size={width * 0.155} season={season} />
            </Pressable>
          )}
          {preview && (
            <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, backgroundColor: 'rgba(20,18,28,0.85)', paddingHorizontal: 10, paddingVertical: 4 }}>
              <Icon as={Lock} size={12} color="#ffffff" />
              <Text variant="caption" style={{ color: '#ffffff' }}>
                A look at {preview.item.name}
              </Text>
            </View>
          )}
        </View>
        <View accessibilityLiveRegion="polite" style={{ paddingHorizontal: 14, paddingVertical: 12, gap: 2, minHeight: 64 }}>
          <Text variant="micro" style={{ color: colors.accent }}>
            Mako
          </Text>
          <Text variant="footnote" weight="semiBold" style={{ color: colors.ink }}>
            {says}
          </Text>
        </View>
      </View>

      <Pressable onPress={() => router.push('/progress')} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
        <Icon as={Trophy} size={15} color={colors.gold} />
        <Text variant="footnote" style={{ color: colors.ink2, flex: 1 }}>
          {earned.length === 0 ? 'The shelves are empty: every achievement you earn stands on them. ' : `On the shelves: ${earned.length > SHELF_ROOM ? `your latest ${SHELF_ROOM} achievements` : earned.length === 1 ? 'your first achievement' : `your ${earned.length} achievements`}. `}
          <Text variant="footnote" weight="bold" style={{ color: colors.accent }}>
            See them all
          </Text>
        </Text>
      </Pressable>

      {/* The picker: a tab for each part of the room, then that part's things. */}
      <View style={{ borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 12, gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="tablist">
          {room.slots.map((s) => {
            const on = s.key === slot.key;
            const hasNew = s.items.some((i) => fresh.has(i.code));
            const count = `${s.items.filter((i) => i.unlocked).length}/${s.items.length}`;
            return (
              <Tappable
                key={s.key}
                onPress={() => setTab(s.key)}
                radius={12}
                style={{ flexGrow: 1, flexBasis: '30%' }}
                surfaceStyle={{ alignItems: 'center', gap: 2, paddingVertical: 8, borderWidth: 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentTint : colors.surface2 }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${s.label}, ${count} unlocked${hasNew ? ', something new' : ''}`}>
                <Icon as={SLOT_ICON[s.key]} size={18} color={on ? colors.accent : colors.ink2} />
                <Text variant="caption" numberOfLines={1} style={{ color: on ? colors.accent : colors.ink2 }}>
                  {s.label}
                </Text>
                <Text variant="caption" weight="medium" style={{ color: on ? colors.accent : colors.ink3, fontVariant: ['tabular-nums'] }}>
                  {count}
                </Text>
                {hasNew && <View style={{ position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.fillWatch }} />}
              </Tappable>
            );
          })}
        </View>
        <View style={{ gap: 8 }}>
          {slot.items.map((item) => {
            const r = item.requirement;
            const locked = !item.unlocked && r;
            return (
              <Tappable
                key={item.code}
                onPress={() => pick(item)}
                radius={14}
                surfaceStyle={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderWidth: item.equipped ? 2 : 1, borderColor: item.equipped ? colors.accent : colors.line, backgroundColor: colors.surface }}
                accessibilityRole="button"
                accessibilityState={{ selected: item.equipped }}
                accessibilityLabel={`${item.name}${fresh.has(item.code) ? ', new' : ''}. ${locked ? `Locked: ${r.label}, ${xp(r.progress)} of ${xp(r.target)}` : item.blurb.replace(/\.$/, '')}${item.equipped ? '. In the room' : ''}`}>
                <View style={{ width: 88, height: 64, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface2, opacity: item.unlocked ? 1 : 0.5 }}>
                  <RoomThumb slot={slot.key} code={item.code} width={88} height={64} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text variant="subhead" weight="bold" numberOfLines={1} style={{ color: colors.ink, flexShrink: 1 }}>
                      {item.name}
                    </Text>
                    {fresh.has(item.code) && (
                      <View style={{ borderRadius: 999, backgroundColor: colors.fillWatch, paddingHorizontal: 6 }}>
                        <Text variant="micro" style={{ color: '#2b1c00', fontSize: 9.5, lineHeight: 16 }}>
                          New
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text variant="caption" weight="medium" numberOfLines={2} style={{ color: colors.ink2 }}>
                    {item.blurb}
                  </Text>
                  {locked && (
                    <>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                        <Icon as={Lock} size={11} color={colors.ink2} />
                        <Text variant="caption" numberOfLines={1} style={{ color: colors.ink2, flexShrink: 1 }}>
                          {r.label}
                        </Text>
                        <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                          · {xp(r.progress)}/{xp(r.target)}
                        </Text>
                      </View>
                      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.track, marginTop: 2 }}>
                        <View style={{ width: `${Math.min(100, (100 * r.progress) / r.target)}%`, height: 6, borderRadius: 3, backgroundColor: colors.primary }} />
                      </View>
                    </>
                  )}
                </View>
                <View style={{ width: 20, alignItems: 'center' }}>{item.equipped ? <Icon as={Check} size={18} color={colors.accent} strokeWidth={2.6} /> : !item.unlocked ? <Icon as={Lock} size={15} color={colors.ink3} /> : null}</View>
              </Tappable>
            );
          })}
        </View>
        <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
          Press a locked one to see it in the room for a moment.
        </Text>
      </View>
    </ScrollView>
  );
}
