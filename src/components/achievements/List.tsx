import { useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { xp, type Gamification } from '@/lib/api/gamification';
import { GROUPS, groupOf, iconOf } from '@/lib/gamification/catalogue';
import { relativeDay } from '@/lib/schedule';

import { headColor, Slab, SlabText, useSlabColors } from './Slab';

// The achievements as slabs, by group, for reading: the icon alone at the
// start (the frames belong to the tree), the coloured first line, the name,
// what it takes and how far along. A filter narrows it to the earned ones or
// the ones still to do.

export type Achievement = Gamification['achievements'][number];
type Filter = 'all' | 'earned' | 'todo';

export const headline = (a: Achievement, on: boolean) => (on ? (a.tier === 'challenge' ? 'Challenge complete!' : 'Achievement unlocked!') : a.tier === 'challenge' ? 'Challenge' : a.tier === 'goal' ? 'Goal' : 'Achievement');

/** One achievement as a slab: in the list, and under the tree for the one chosen. */
export function AchievementSlab({ a, now }: { a: Achievement; now: number }) {
  const mc = useSlabColors();
  const on = !!a.unlocked_at;
  const hidden = a.secret && !on;
  const kind = a.tier === 'advancement' ? 'achievement' : a.tier;
  const detail = on ? `Earned ${relativeDay(Date.parse(a.unlocked_at!), now)}.` : hidden ? '' : `${xp(a.progress)} / ${xp(a.target)}`;
  return (
    <View accessible accessibilityLabel={`${headline(a, on)} ${a.title}. ${a.description} ${detail}`}>
      <Slab icon={iconOf(a.code, hidden)} dim={!on} locked={!on}>
        <SlabText size={14} color={on ? headColor(mc, kind) : mc.lockedText}>
          {headline(a, on)}
        </SlabText>
        <SlabText color={on ? mc.title : mc.lockedTitle}>{a.title}</SlabText>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 16, color: mc.sub }}>
          {[a.description, detail].filter(Boolean).join(' ')}
        </Text>
        {!on && !hidden && a.target > 1 && (
          <View style={{ height: 4, backgroundColor: mc.bar, marginTop: 4 }}>
            <View style={{ height: 4, width: `${Math.min(100, (100 * a.progress) / Math.max(1, a.target))}%`, backgroundColor: headColor(mc, kind) }} />
          </View>
        )}
      </Slab>
    </View>
  );
}

export function AchievementList({ g, now }: { g: Gamification; now: number }) {
  const colors = useColors();
  const [filter, setFilter] = useState<Filter>('all');
  const earned = g.achievements.filter((a) => a.unlocked_at).length;
  const counts: Record<Filter, number> = { all: g.achievements.length, earned, todo: g.achievements.length - earned };
  const shown = g.achievements.filter((a) => filter === 'all' || (filter === 'earned') === !!a.unlocked_at);
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Which achievements to show">
        {(['all', 'earned', 'todo'] as const).map((f) => (
          <Chip key={f} label={`${{ all: 'All', earned: 'Earned', todo: 'To do' }[f]} ${counts[f]}`} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>
      {shown.length === 0 && (
        <Text variant="subhead" style={{ color: colors.ink2, textAlign: 'center', paddingVertical: 16 }}>
          {filter === 'earned' ? 'None yet. The first one takes a single answer.' : 'Every one of them earned. That’s the whole wall.'}
        </Text>
      )}
      {GROUPS.map((group) => {
        const list = shown.filter((a) => groupOf(a.code) === group.key);
        if (list.length === 0) return null;
        const all = g.achievements.filter((a) => groupOf(a.code) === group.key);
        return (
          <View key={group.key} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="micro" accessibilityRole="header" style={{ color: colors.ink2 }}>
                {group.label}
              </Text>
              <Text variant="micro" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                {all.filter((a) => a.unlocked_at).length}/{all.length}
              </Text>
            </View>
            {list.map((a) => (
              <AchievementSlab key={a.code} a={a} now={now} />
            ))}
          </View>
        );
      })}
    </View>
  );
}
