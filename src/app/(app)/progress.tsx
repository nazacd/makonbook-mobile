import { Award, CalendarCheck, Flame, Sparkles, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { AchievementList } from '@/components/achievements/List';
import { AchievementTree } from '@/components/achievements/Tree';
import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/Progress';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ErrorState, Skeleton } from '@/components/States';
import { Text } from '@/components/Text';
import { useColors, withAlpha } from '@/design/colors';
import { fonts } from '@/design/typography';
import { describeError } from '@/lib/api/errors';
import { useGamification, xp, type Gamification, type Quest } from '@/lib/api/gamification';
import { useNow } from '@/lib/clock';
import { relativeDay, schoolDate } from '@/lib/schedule';

// Your progress (the API's spec 27): the level and its XP bar, the streak,
// today's and this week's quests, every achievement (as the tree, or as a
// list to read), and the last things that earned XP. All of it comes from
// the server; nothing is computed here.
export default function ProgressScreen() {
  const colors = useColors();
  const q = useGamification();
  const now = useNow();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 14 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={colors.ink2} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}>
      <Text variant="subhead" style={{ color: colors.ink2 }}>
        XP for everything you do here: levels, a streak, quests and achievements.
      </Text>
      {q.data ? (
        <Loaded g={q.data} now={now} />
      ) : q.isError ? (
        <ErrorState title="Your progress didn’t load" message={describeError(q.error)} onRetry={() => q.refetch()} retrying={q.isFetching} />
      ) : (
        [0, 1, 2].map((i) => (
          <Card key={i}>
            <Skeleton width="40%" height={14} />
            <View style={{ height: 14 }} />
            <Skeleton width="60%" height={34} />
            <View style={{ height: 12 }} />
            <Skeleton height={8} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}

function Figure({ children, size }: { children: string | number; size: number }) {
  const colors = useColors();
  return (
    <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: size, lineHeight: Math.round(size * 1.15), letterSpacing: -0.03 * size, color: colors.ink, fontVariant: ['tabular-nums'] }}>
      {children}
    </Text>
  );
}

function Loaded({ g, now }: { g: Gamification; now: number }) {
  const colors = useColors();
  const [view, setView] = useState<'tree' | 'list'>('tree');
  const span = Math.max(1, g.next_level_xp - g.level_floor);
  const unlocked = g.achievements.filter((a) => a.unlocked_at).length;
  const today = schoolDate(now);
  return (
    <>
      <Card tint="primary">
        <CardLabel icon={Trophy} label="Level" hue="primary" />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }} accessible accessibilityLabel={`Level ${g.level}, ${g.level_title}`}>
            <Figure size={44}>{g.level}</Figure>
            <Text variant="title3" style={{ color: colors.ink2 }}>
              {g.level_title}
            </Text>
          </View>
          <Text variant="footnote" style={{ color: colors.ink2, paddingBottom: 6 }}>
            <Text variant="footnote" weight="bold" style={{ color: colors.ink }}>
              {xp(g.xp_total)} XP
            </Text>{' '}
            in all{g.xp_today > 0 ? `, ${xp(g.xp_today)} today` : ''}
          </Text>
        </View>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={(g.xp_total - g.level_floor) / span} height={8} accessibilityLabel={`${xp(g.next_level_xp - g.xp_total)} XP to level ${g.level + 1}`} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text variant="caption" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
            {xp(g.level_floor)}
          </Text>
          <Text variant="caption" style={{ color: colors.ink2 }}>
            {xp(g.next_level_xp - g.xp_total)} XP to level {g.level + 1}
          </Text>
          <Text variant="caption" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
            {xp(g.next_level_xp)}
          </Text>
        </View>
        {g.leveled_up_today && (
          <Text variant="footnote" weight="bold" style={{ color: colors.accent, marginTop: 8 }}>
            Level {g.level} unlocked today. Keep the momentum going.
          </Text>
        )}
      </Card>

      <Card tint="amber">
        <CardLabel icon={Flame} label="Streak" hue="amber" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <Icon as={Flame} size={20} color={colors.fillWatch} fill={withAlpha(colors.fillWatch, 0.25)} />
          <Figure size={32}>{g.streak.current}</Figure>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {g.streak.current === 1 ? 'day' : 'days'} in a row
          </Text>
        </View>
        <Text variant="footnote" style={{ color: colors.ink2, marginTop: 2 }}>
          Best {g.streak.best}. {g.streak.at_risk ? 'Nothing yet today: one short session keeps it alive.' : g.streak.active_today ? 'Today counts already.' : 'Any XP today starts one.'}
        </Text>
        <View accessible accessibilityLabel={`The last ${g.streak.days.length} days: ${g.streak.days.filter((d) => d.active).length} active`} style={{ flexDirection: 'row', gap: 4, marginTop: 12 }}>
          {g.streak.days.map((d) => (
            <View
              key={d.day}
              style={{ flex: 1, aspectRatio: 1, borderRadius: 5, backgroundColor: d.active ? colors.fillWatch : 'transparent', borderWidth: d.active ? 0 : d.day === today ? 2 : 1, borderColor: d.day === today ? colors.fillWatch : colors.line }}
            />
          ))}
        </View>
      </Card>

      <QuestList title="Today’s quests" quests={g.quests.daily} note={`New ones ${resetsIn(g.quests.resets_at, now)}.`} />
      <QuestList title="This week’s quests" quests={g.quests.weekly} note="Monday to Sunday." />

      <Card tint="violet">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <CardLabel icon={Award} label="Achievements" hue="violet" />
          <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
            {unlocked} of {g.achievements.length}
          </Text>
        </View>
        <View style={{ marginTop: 12, marginBottom: 14 }}>
          <SegmentedControl
            accessibilityLabel="How to show the achievements"
            value={view}
            onChange={setView}
            options={[
              { value: 'tree', label: 'Tree' },
              { value: 'list', label: 'List' },
            ]}
          />
        </View>
        {view === 'tree' ? <AchievementTree g={g} now={now} /> : <AchievementList g={g} now={now} />}
      </Card>

      <Card tint="slate">
        <CardLabel icon={Sparkles} label="Recent XP" hue="slate" />
        {g.recent.length === 0 ? (
          <Text variant="subhead" style={{ color: colors.ink2, marginTop: 12 }}>
            Nothing yet. A mock test, a homework set, a round of words: it all counts.
          </Text>
        ) : (
          <View style={{ marginTop: 6 }}>
            {g.recent.map((e, i) => (
              <View key={i} accessible accessibilityLabel={`${e.title}, ${relativeDay(Date.parse(e.happened_at), now)}, plus ${e.amount} XP`} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.lineSoft }}>
                <View style={{ flex: 1 }}>
                  <Text variant="subhead" numberOfLines={1} style={{ color: colors.ink }}>
                    {e.title}
                  </Text>
                  <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                    {relativeDay(Date.parse(e.happened_at), now)}
                  </Text>
                </View>
                <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 16, color: colors.accent, fontVariant: ['tabular-nums'] }}>
                  +{e.amount}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>
    </>
  );
}

function QuestList({ title, quests, note }: { title: string; quests: Quest[]; note: string }) {
  const colors = useColors();
  const done = quests.filter((q) => q.done_at).length;
  return (
    <Card tint="teal">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardLabel icon={CalendarCheck} label={title} hue="teal" />
        <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
          {done} of {quests.length} done
        </Text>
      </View>
      <View style={{ gap: 14, marginTop: 12 }}>
        {quests.map((q) => {
          const on = !!q.done_at;
          return (
            <View key={q.code} accessible accessibilityLabel={`${q.title}. ${on ? 'Done' : `${q.progress} of ${q.target}, ${q.reward_xp} XP`}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Text variant="subhead" style={{ flex: 1, color: on ? colors.ink2 : colors.ink, textDecorationLine: on ? 'line-through' : 'none' }}>
                  {q.title}
                </Text>
                <View>
                  <Chip label={on ? 'done' : `+${q.reward_xp} XP`} tone={on ? 'good' : 'primary'} />
                </View>
              </View>
              <View style={{ marginTop: 8 }}>
                <ProgressBar value={q.progress / Math.max(1, q.target)} fill={on ? 'fillGood' : 'primary'} />
              </View>
              <Text variant="caption" weight="medium" style={{ color: colors.ink2, marginTop: 4, fontVariant: ['tabular-nums'] }}>
                {q.progress} / {q.target}
              </Text>
            </View>
          );
        })}
      </View>
      <Text variant="caption" weight="medium" style={{ color: colors.ink3, marginTop: 12 }}>
        {note}
      </Text>
    </Card>
  );
}

/** "in 5 h", "in 40 min", from the server's reset time. */
function resetsIn(at: string, now: number): string {
  const ms = Date.parse(at) - now;
  if (ms <= 60_000) return 'any moment now';
  const h = Math.floor(ms / 3_600_000);
  return h >= 1 ? `in ${h} h` : `in ${Math.round(ms / 60_000)} min`;
}
