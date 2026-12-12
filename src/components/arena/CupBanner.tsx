import { ArrowRight, Trophy } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import type { ArenaMe } from '@/lib/api/arena';

import { openCup, untilText, useLeft } from './cups/format';
import { AText, Mono } from './parts';
import { useArena } from './theme';

// The lobby's line about the cup the reader is in (the web's CupBanner in
// screens/arena/Cups.tsx).

/** The cup the player is in, on the lobby: its name, how it stands, and the way to it. Whatever shows it leaves the gap around it. */
export function CupBanner({ cup }: { cup: NonNullable<ArenaMe['cup']> }) {
  const { c } = useArena();
  const left = useLeft(cup.at);
  const when = cup.status === 'registration' ? (left > 0 ? `starts in ${untilText(left)}` : 'starting') : left > 0 ? `round ${cup.round} in ${untilText(left)}` : `round ${cup.round} being played`;
  return (
    <Pressable onPress={() => openCup(cup.id)} accessibilityRole="button" accessibilityLabel={`Your cup, ${cup.name}: ${when}`} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: c.gold, backgroundColor: c.goldPale, opacity: pressed ? 0.85 : 1 })}>
      <Trophy size={18} strokeWidth={1.75} color={c.gold} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AText weight="semiBold" numberOfLines={1}>
          {cup.name}
        </AText>
        <Mono size={12} color={c.soft}>
          {when}
        </Mono>
      </View>
      <ArrowRight size={15} strokeWidth={1.75} color={c.gold} />
    </Pressable>
  );
}
