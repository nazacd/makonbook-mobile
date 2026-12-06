import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { ArrowRight, BookOpen, Check, CircleHelp, Clock, CloudUpload, Flame, Globe2, Layers, Library, Play, Plus, Shuffle, SlidersHorizontal, Target, TextCursorInput, Trophy, Type, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { CardLabel } from '@/components/CardLabel';
import { Chip } from '@/components/Chip';
import { ConnectionLine } from '@/components/ConnectionLine';
import { SectionHeading } from '@/components/home/launch';
import { Icon } from '@/components/Icon';
import { ProgressRing } from '@/components/Progress';
import { useTabBottomPadding, useTabTopPadding } from '@/components/shell/AppTabs';
import { SectionTile } from '@/components/shell/SectionTile';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useOnHue } from '@/components/vocab/decks';
import { ListsSheet, UnitChips } from '@/components/vocab/ListsSheet';
import { SpacingIntro } from '@/components/vocab/SpacingIntro';
import { UnitBar } from '@/components/vocab/UnitBar';
import { useColors, withAlpha, type Hue } from '@/design/colors';
import { fonts } from '@/design/typography';
import { apiUrl } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useMe } from '@/lib/api/queries';
import { isDeckSlug, useGameStats, useLeaderboard, useMyDecks, useStudyDeck } from '@/lib/api/vocabSocial';
import { useNow } from '@/lib/clock';
import { usePerson } from '@/lib/practice/hooks';
import { addDays, schoolDate } from '@/lib/schedule';
import { MEDAL, monthName } from '@/lib/vocab/board';
import { clock, GAMES, MIN_WORDS, nextMilestone, reviewsToday, streak, useBests, type GameId } from '@/lib/vocab/games';
import { useSaveSettings, useSettings, useVocabState, useVocabSync } from '@/lib/vocab/hooks';
import { introSeen, markIntroSeen, type Settings } from '@/lib/vocab/local';
import { almostDone, listName, listProgress } from '@/lib/vocab/progress';
import { activeLists, formatGap, newToday, queue } from '@/lib/vocab/scheduler';

// The student's Words tab (the web's Vocabulary, laid out for a phone after
// the reference app's): today's words and the way in to studying them; the
// ways to practise (the flashcards, which decide when a word comes back, and
// three games on the same words); the lists being studied; the decks students
// make; then today's count, the streak, the month's leaderboard and how far
// the lists have got. Setup (new words a day, which lists) is behind the
// sliders. Studying and the games work offline once the deck is here.
export function StudentWords() {
  const colors = useColors();
  const nowMs = useNow();
  const now = new Date(nowMs);
  const person = usePerson();
  const deck = useStudyDeck();
  const state = useVocabState();
  const settings = useSettings();
  const save = useSaveSettings();
  const sync = useVocabSync(true);
  const [pulling, setPulling] = useState(false);
  const [sheet, setSheet] = useState(false);
  const bests = useBests();
  const stats = useGameStats();
  const me = useMe().data;
  const enrolled = me?.kind === 'student' && me.status !== 'registered';
  const board = useLeaderboard(enrolled ? 'groups' : 'all');
  const myDecks = useMyDecks();
  const ownDecks = (myDecks.data ?? []).filter((d) => d.mine).length;
  const addedDecks = (myDecks.data ?? []).length - ownDecks;
  const best = (g: GameId) => stats.data?.[g]?.best ?? bests.data?.[g].best ?? null;
  // The explanation of spacing: offered once, before the first word is studied.
  const seen = useQuery({ queryKey: ['vocab-intro', person], queryFn: () => introSeen(person), staleTime: Infinity });
  const [intro, setIntro] = useState<'auto' | 'open' | 'closed'>('auto');
  const closeIntro = () => {
    void markIntroSeen(person);
    setIntro('closed');
  };

  const cards = state.data?.cards ?? new Map();
  const loaded: Settings = settings.data ?? { active: [], newPerDay: 20 };
  const s: Settings = { ...loaded, active: deck.data ? activeLists(loaded, deck.data, cards) : loaded.active };
  const log = state.data?.log ?? [];
  const newLeft = Math.max(0, s.newPerDay - newToday(log, now));
  const q = deck.data ? queue(deck.data, s.active, cards, now, newLeft) : null;
  const toStudy = q ? q.due.length + q.fresh.length : 0;
  // When the next card comes due, if nothing is due now.
  let next: number | null = null;
  if (deck.data && toStudy === 0) {
    for (const l of deck.data.lists) {
      if (!s.active.includes(l.slug)) continue;
      for (const w of l.words) {
        const due = cards.get(w.id)?.due.getTime();
        if (due != null && (next == null || due < next)) next = due;
      }
    }
  }
  const studying = deck.data?.lists.filter((l) => s.active.includes(l.slug)) ?? [];
  // The next list is offered when SAT MAKON's own lists are nearly through; a student's decks don't count here.
  const nearlyDone = deck.data ? almostDone({ ...deck.data, lists: deck.data.lists.filter((l) => !isDeckSlug(l.slug)) }, s.active, cards, s.newPerDay) : null;
  const add = (slug: string) => save.mutate({ ...s, active: [...s.active, slug] });

  const today = schoolDate(nowMs);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const reviewed = new Set(log.map((r) => schoolDate(Date.parse(r.reviewed_at))));
  const doneToday = reviewsToday(log, nowMs);
  const days = streak(log, nowMs);
  const totals = studying.reduce(
    (t, l) => {
      const p = listProgress(l, cards);
      return { total: t.total + p.total, learned: t.learned + p.learned, started: t.started + p.started };
    },
    { total: 0, learned: 0, started: 0 },
  );
  const milestone = nextMilestone(totals.learned);
  // The word on the hero's card: the one that comes first today; before a list is picked, the first list's first word.
  const upNext = (q ? (q.due[0] ?? q.fresh[0]) : undefined) ?? (s.active.length === 0 ? deck.data?.lists[0]?.words[0] : undefined);
  const wordsToPlay = studying.reduce((n, l) => n + l.words.length, 0);
  const locked = wordsToPlay < MIN_WORDS;
  const hasLists = !!deck.data && deck.data.lists.length > 0;
  const padBottom = useTabBottomPadding(110);
  const padTop = useTabTopPadding(12);

  return (
    <>
      <ScrollView
        className="flex-1 bg-brand"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: padTop, paddingBottom: padBottom, paddingHorizontal: 16, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              // The spinner is for a pull only, not the quiet syncs a change starts.
              setPulling(true);
              Promise.all([sync.refetch(), board.refetch(), stats.refetch(), myDecks.refetch()]).finally(() => setPulling(false));
            }}
            tintColor={colors.ink2}
            colors={[colors.ink]}
            progressBackgroundColor={colors.surface}
          />
        }>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.title, flex: 1 }}>
            Words
          </Text>
          {hasLists && (
            <>
              <HeadButton icon={CircleHelp} label="How the words stick" onPress={() => setIntro('open')} />
              <HeadButton icon={SlidersHorizontal} label="Lists and pace" onPress={() => setSheet(true)} />
            </>
          )}
        </View>
        <ConnectionLine detail="progress sends when online" />

        {!deck.data ? (
          deck.isPending || sync.isPending ? (
            <View style={{ gap: 14 }}>
              <Skeleton height={190} radius={24} />
              <Skeleton height={132} radius={20} />
              <Skeleton height={132} radius={20} />
            </View>
          ) : (
            <ErrorState title="Couldn’t load the words" message={sync.error ? describeError(sync.error) : 'Pull down to try again.'} onRetry={() => sync.refetch()} retrying={sync.isFetching} />
          )
        ) : !hasLists ? (
          <EmptyState icon={BookOpen} title="Words are on the way" message="The word lists appear here once they are ready." />
        ) : (
          <>
            <Hero
              picking={s.active.length === 0}
              firstList={listName(deck.data.lists[0]!.title)}
              toStudy={toStudy}
              fresh={q?.fresh.length ?? 0}
              due={q?.due.length ?? 0}
              nextIn={next != null ? formatGap(next - nowMs) : null}
              newDone={newLeft === 0}
              canPlay={!locked}
              upNext={upNext ? { word: upNext.word, note: upNext.part_of_speech ?? 'next up' } : null}
            />

            {s.active.length === 0 ? (
              <Card>
                <UnitChips lists={deck.data.lists} onAdd={add} inset={68} />
              </Card>
            ) : (
              <>
                <SectionHeading>Ways to practise</SectionHeading>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  <Mode to="/vocab/study" icon={Layers} hue="violet" title="Flashcards" blurb="Recall the meaning, then rate yourself" chip={toStudy > 0 ? `${toStudy} today` : 'Done today'} chipOn={toStudy > 0} />
                  <Mode to={GAMES.pairs.href} icon={Shuffle} hue="teal" title={GAMES.pairs.title} blurb={GAMES.pairs.blurb} chip={best('pairs') != null ? `Best ${clock(best('pairs')!)}` : 'New'} chipOn={best('pairs') == null} locked={locked} />
                  <Mode to={GAMES.unscramble.href} icon={Type} hue="orange" title={GAMES.unscramble.title} blurb={GAMES.unscramble.blurb} chip={best('unscramble') != null ? `Best ${best('unscramble')}/8` : 'New'} chipOn={best('unscramble') == null} locked={locked} />
                  <Mode to={GAMES.gap.href} icon={TextCursorInput} hue="pink" title={GAMES.gap.title} blurb={GAMES.gap.blurb} chip={best('gap') != null ? `Best ${best('gap')}/10` : 'New'} chipOn={best('gap') == null} locked={locked} />
                </View>
                <Text variant="footnote" style={{ color: colors.ink3, marginTop: -4 }}>
                  The games are extra practice: only the flashcards move a word’s next review.
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <SectionHeading>Your lists</SectionHeading>
                  <Pressable onPress={() => setSheet(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Add a list" style={({ pressed }) => ({ minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, opacity: pressed ? 0.6 : 1 })}>
                    <Icon as={Plus} size={15} color={colors.accent} />
                    <Text variant="subhead" weight="semiBold" style={{ color: colors.accent }}>
                      Add a list
                    </Text>
                  </Pressable>
                </View>
                <View style={{ gap: 10 }}>
                  {studying.map((l) => {
                    const p = listProgress(l, cards);
                    const name = listName(l.title);
                    return (
                      <Tappable
                        key={l.slug}
                        onPress={() => router.push({ pathname: '/vocab/list/[slug]', params: { slug: l.slug } })}
                        radius={20}
                        surfaceStyle={{ borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, gap: 12 }}
                        accessibilityRole="button"
                        accessibilityLabel={`${name}, ${p.learned} of ${p.total} learned`}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
                            <Text variant="headline" weight="extraBold" maxFontSizeMultiplier={1.2} style={{ color: colors.accent }}>
                              {name.replace(/\D/g, '') || name[0]?.toUpperCase()}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text variant="headline" numberOfLines={1} style={{ color: colors.ink }}>
                              {name}
                            </Text>
                            <Text variant="footnote" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
                              {p.total} {p.total === 1 ? 'word' : 'words'} · {p.started - p.learned} learning
                            </Text>
                          </View>
                          <Text variant="subhead" weight="semiBold" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                            {p.learned}/{p.total}
                          </Text>
                        </View>
                        <UnitBar progress={p} />
                      </Tappable>
                    );
                  })}
                </View>
                {nearlyDone && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, marginTop: -6 }}>
                    <Icon as={Layers} size={17} color={colors.ink3} />
                    <Text variant="subhead" style={{ color: colors.ink2 }}>
                      {listName(nearlyDone.ending.title)} almost done ·
                    </Text>
                    <Pressable onPress={() => add(nearlyDone.next.slug)} accessibilityRole="button" accessibilityLabel={`Add ${listName(nearlyDone.next.title)}`} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, opacity: pressed ? 0.6 : 1 })}>
                      <Icon as={Plus} size={15} color={colors.accent} />
                      <Text variant="subhead" weight="semiBold" style={{ color: colors.accent }}>
                        Add {listName(nearlyDone.next.title)}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}

            <SectionHeading>Decks</SectionHeading>
            <Decks mine={ownDecks + addedDecks === 0 ? 'Make one with your own words' : `${ownDecks} made${addedDecks ? ` · ${addedDecks} added` : ''}`} />

            {s.active.length > 0 && (
              <>
                <SectionHeading>Your numbers</SectionHeading>
                <Card tint="amber">
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                    <ProgressRing value={doneToday + toStudy > 0 ? doneToday / (doneToday + toStudy) : 0} size={72} stroke={8} fill={toStudy === 0 && doneToday > 0 ? 'fillGood' : 'primary'} accessibilityLabel="Today’s words done">
                      {toStudy === 0 && doneToday > 0 ? (
                        <Icon as={Check} size={28} strokeWidth={3} color={colors.good} />
                      ) : (
                        <Text variant="subhead" weight="extraBold" maxFontSizeMultiplier={1.2} style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                          {Math.round((doneToday + toStudy > 0 ? doneToday / (doneToday + toStudy) : 0) * 100)}%
                        </Text>
                      )}
                    </ProgressRing>
                    <View style={{ flex: 1 }}>
                      <Text variant="micro" style={{ color: colors.ink3 }}>
                        Today
                      </Text>
                      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 28, lineHeight: 34, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                        {doneToday}
                      </Text>
                      <Text variant="footnote" style={{ color: colors.ink2 }}>
                        {doneToday === 1 ? 'answer' : 'answers'} so far{toStudy > 0 ? ` · ${toStudy} to go` : ''}
                      </Text>
                    </View>
                  </View>
                  <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                      <Icon as={Flame} size={16} color={days > 0 ? colors.orange : colors.ink3} />
                      <Text variant="subhead" weight="semiBold" style={{ color: colors.ink, flex: 1 }}>
                        {days > 0 ? `${days}-day streak` : 'No streak yet'}
                      </Text>
                      <Text variant="footnote" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                        {week.filter((d) => reviewed.has(d)).length} of 7 days
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      {week.map((d) => {
                        const on = reviewed.has(d);
                        const isToday = d === today;
                        return (
                          <View key={d} accessible accessibilityLabel={`${d}${isToday ? ', today' : ''}: ${on ? 'studied' : 'not studied'}`} style={{ alignItems: 'center', gap: 4 }}>
                            <Text variant="caption" style={{ color: colors.ink3 }}>
                              {'SMTWTFS'[new Date(`${d}T00:00:00Z`).getUTCDay()]}
                            </Text>
                            <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (isToday ? colors.primary : colors.accentTint) : 'transparent', borderWidth: on ? 0 : isToday ? 2 : 1, borderColor: isToday ? colors.accent : colors.line }}>
                              {on && <Icon as={Check} size={14} strokeWidth={3} color={isToday ? colors.onPrimary : colors.accent} />}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                    {days > 0 && !reviewed.has(today) && (
                      <Text variant="footnote" style={{ color: colors.ink2, marginTop: 12 }}>
                        Study today to keep it going.
                      </Text>
                    )}
                  </View>
                </Card>
              </>
            )}

            <Card tint="pink" onPress={() => router.push('/vocab/leaderboard')} accessibilityLabel="Leaderboard: see the whole board">
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardLabel icon={Trophy} label="Leaderboard" hue="pink" />
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  {board.data ? `${monthName(board.data.month)} · ${enrolled ? 'your groups' : 'everyone'}` : ''}
                </Text>
              </View>
              {board.data && board.data.entries.length > 0 ? (
                <View style={{ gap: 4, marginTop: 12 }}>
                  {[...board.data.entries.slice(0, 3), ...(board.data.me && board.data.me.rank > 3 ? [board.data.me] : [])].map((e) => {
                    const medal = MEDAL[e.rank - 1];
                    const [first = '', lastName = ''] = e.name.split(' ');
                    return (
                      <View key={`${e.rank}-${e.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: e.me ? colors.accentTint : 'transparent' }}>
                        <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: medal?.bg ?? colors.surface2 }}>
                          <Text variant="caption" weight="extraBold" style={{ color: medal?.fg ?? colors.ink2, fontVariant: ['tabular-nums'] }}>
                            {e.rank}
                          </Text>
                        </View>
                        <Avatar kind="student" firstName={first} lastName={lastName} id={e.rank * 7 + e.name.length} size={26} photoUrl={apiUrl(e.photo_url) ?? undefined} />
                        <Text variant="subhead" weight={e.me ? 'bold' : undefined} numberOfLines={1} style={{ color: e.me ? colors.accent : colors.ink, flex: 1 }}>
                          {e.me ? 'You' : e.name}
                        </Text>
                        <Text variant="footnote" weight="semiBold" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
                          {e.points}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text variant="footnote" style={{ color: colors.ink2, marginTop: 12 }}>
                  {board.isPending ? 'Loading…' : board.isError ? 'The board needs the connection.' : 'Nobody has points yet this month. Yours could be the first.'}
                </Text>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 }}>
                <Text variant="subhead" weight="semiBold" style={{ color: colors.accent }}>
                  See the whole board
                </Text>
                <Icon as={ArrowRight} size={15} color={colors.accent} />
              </View>
            </Card>

            {totals.total > 0 && (
              <Card tint="green">
                <CardLabel icon={Target} label="Your progress" hue="green" />
                <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 32, lineHeight: 38, color: colors.ink, marginTop: 10, fontVariant: ['tabular-nums'] }}>
                  {Math.round((totals.learned / totals.total) * 100)}%
                </Text>
                <Text variant="footnote" style={{ color: colors.ink2 }}>
                  of the words in your lists learned
                </Text>
                <View accessible accessibilityRole="image" accessibilityLabel={`${totals.learned} learned, ${totals.started - totals.learned} learning, ${totals.total - totals.started} new`} style={{ flexDirection: 'row', height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden', marginTop: 12 }}>
                  <View style={{ width: `${(100 * totals.learned) / totals.total}%`, backgroundColor: colors.fillGood }} />
                  <View style={{ width: `${(100 * (totals.started - totals.learned)) / totals.total}%`, backgroundColor: withAlpha(colors.accent, 0.55) }} />
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  {(
                    [
                      ['New', totals.total - totals.started],
                      ['Learning', totals.started - totals.learned],
                      ['Learned', totals.learned],
                    ] as const
                  ).map(([label, n]) => (
                    <View key={label} style={{ flex: 1, alignItems: 'center', borderRadius: 12, backgroundColor: colors.surface2, paddingVertical: 8 }}>
                      <Text variant="title3" maxFontSizeMultiplier={1.2} style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                        {n}
                      </Text>
                      <Text variant="caption" weight="medium" style={{ color: colors.ink2 }}>
                        {label}
                      </Text>
                    </View>
                  ))}
                </View>
                <Text variant="footnote" style={{ color: colors.ink2, marginTop: 12 }}>
                  Next milestone: {milestone} words learned ({milestone - totals.learned} to go)
                </Text>
              </Card>
            )}

            {(sync.data?.pending ?? 0) > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon as={CloudUpload} size={16} color={colors.ink3} />
                <Text variant="footnote" style={{ color: colors.ink2, flex: 1 }}>
                  Progress sends to your teachers when you’re online
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
      {deck.data && (
        <ListsSheet
          visible={sheet}
          deck={deck.data}
          settings={s}
          onClose={(nextSettings) => {
            setSheet(false);
            const changed = nextSettings.newPerDay !== s.newPerDay || nextSettings.active.join() !== s.active.join();
            if (changed) save.mutate(nextSettings);
          }}
        />
      )}
      {(intro === 'open' || (intro === 'auto' && seen.data === false && state.data != null && log.length === 0 && s.active.length > 0)) && <SpacingIntro onClose={closeIntro} />}
    </>
  );
}

/** A round button beside the title. */
function HeadButton({ icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
      <Icon as={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

// The card on the fan and the button keep their own colours on the deep
// purple, the same in both themes.
const HERO_INK = '#1a0b3d';

/** Today, on the brand's deep purple: how many words wait and the way in; or which list to pick; or that all is done. A fan of cards shows the word that comes first. */
function Hero({ picking, firstList, toStudy, fresh, due, nextIn, newDone, canPlay, upNext }: { picking: boolean; firstList: string; toStudy: number; fresh: number; due: number; nextIn: string | null; newDone: boolean; canPlay: boolean; upNext: { word: string; note: string } | null }) {
  const colors = useColors();
  const soft = withAlpha('#ffffff', 0.78);
  const pill = (label: string) => (
    <View key={label} style={{ borderRadius: 999, backgroundColor: withAlpha('#ffffff', 0.16), paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text variant="caption" weight="bold" style={{ color: '#ffffff', fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
    </View>
  );
  return (
    <View style={{ borderRadius: 24, backgroundColor: colors.primaryDeep, padding: 20, minHeight: 196, overflow: 'hidden', justifyContent: 'center' }}>
      <View aria-hidden style={{ position: 'absolute', right: -30, bottom: -34, width: 150, height: 124 }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 16, backgroundColor: withAlpha('#ffffff', 0.1), transform: [{ rotate: '14deg' }] }} />
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 16, backgroundColor: withAlpha('#ffffff', 0.2), transform: [{ rotate: '5deg' }] }} />
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 16, backgroundColor: '#ffffff', paddingLeft: 14, paddingRight: 34, paddingBottom: 30, justifyContent: 'center', transform: [{ rotate: '-5deg' }] }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1} style={{ fontFamily: fonts.bold, fontSize: 21, lineHeight: 26, color: HERO_INK }}>
            {upNext?.word ?? 'well done'}
          </Text>
          <Text variant="caption" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1} style={{ color: '#5b6472', fontStyle: 'italic' }}>
            {upNext?.note ?? 'nothing due'}
          </Text>
        </View>
      </View>
      <View style={{ maxWidth: '62%' }}>
        {picking ? (
          <>
            <Text variant="title" accessibilityRole="header" style={{ color: '#ffffff' }}>
              Pick a list to start
            </Text>
            <Text variant="subhead" style={{ color: soft, marginTop: 6 }}>
              About 25 SAT words in each. {firstList} is a good first one.
            </Text>
          </>
        ) : toStudy > 0 ? (
          <>
            <Text accessibilityLabel={`${toStudy} words today`} maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 60, lineHeight: 64, letterSpacing: -1.5, color: '#ffffff', fontVariant: ['tabular-nums'] }}>
              {toStudy}
            </Text>
            <Text variant="subhead" style={{ color: soft }}>
              {toStudy === 1 ? 'word is' : 'words are'} waiting for you today
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              {fresh > 0 && pill(`${fresh} new`)}
              {due > 0 && pill(`${due} to review`)}
              {pill(`about ${Math.max(1, Math.round(toStudy / 4))} min`)}
            </View>
            <Tappable onPress={() => router.push('/vocab/study')} radius={14} style={{ alignSelf: 'flex-start', marginTop: 16 }} surfaceStyle={{ height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff', paddingHorizontal: 20 }} rippleColor={withAlpha(HERO_INK, 0.14)} accessibilityRole="button" accessibilityLabel="Start studying">
              <Icon as={Play} size={16} color={HERO_INK} fill={HERO_INK} />
              <Text variant="callout" weight="bold" style={{ color: HERO_INK }}>
                Start studying
              </Text>
            </Tappable>
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha('#ffffff', 0.16) }}>
                <Icon as={Check} size={20} strokeWidth={2.5} color="#ffffff" />
              </View>
              <Text variant="title2" accessibilityRole="header" style={{ color: '#ffffff', flexShrink: 1 }}>
                All caught up
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Icon as={Clock} size={16} color={soft} />
              <Text variant="subhead" style={{ color: soft, flex: 1 }}>
                {nextIn != null ? `Next word in ${nextIn}` : 'Add a list for more words'}
                {newDone ? ' · today’s new words are done' : ''}
              </Text>
            </View>
            {canPlay && (
              <Text variant="subhead" style={{ color: soft, marginTop: 6 }}>
                A game keeps them warm until then.
              </Text>
            )}
          </>
        )}
      </View>
    </View>
  );
}

/** One way to practise: its mark in its colour, where it stands, what it is. */
function Mode({ to, icon, hue, title, blurb, chip, chipOn, locked = false }: { to: Href; icon: LucideIcon; hue: Hue; title: string; blurb: string; chip: string; chipOn: boolean; locked?: boolean }) {
  const colors = useColors();
  return (
    <Tappable
      onPress={() => router.push(to)}
      disabled={locked}
      radius={20}
      style={{ flexGrow: 1, flexBasis: '45%', opacity: locked ? 0.6 : 1 }}
      surfaceStyle={{ height: 148, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 }}
      accessibilityRole="button"
      accessibilityState={{ disabled: locked }}
      accessibilityLabel={`${title}. ${locked ? 'Needs 5 words' : chip}. ${blurb}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <SectionTile icon={icon} hue={hue} size={40} />
        <Chip label={locked ? 'Needs 5 words' : chip} tone={!locked && chipOn ? 'primary' : 'neutral'} />
      </View>
      <Text variant="headline" numberOfLines={1} style={{ color: colors.ink, marginTop: 10 }}>
        {title}
      </Text>
      <Text variant="footnote" numberOfLines={3} style={{ color: colors.ink2, marginTop: 2 }}>
        {blurb}
      </Text>
    </Tappable>
  );
}

/** The two ways into decks: the student's own, and the ones other students shared. */
function Decks({ mine }: { mine: string }) {
  const colors = useColors();
  const onHue = useOnHue();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Tappable onPress={() => router.push('/vocab/decks')} radius={20} style={{ flex: 1 }} surfaceStyle={{ height: 124, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14, justifyContent: 'space-between' }} accessibilityRole="button" accessibilityLabel={`My decks. ${mine}`}>
        <SectionTile icon={Library} hue="accent" size={40} />
        <View>
          <Text variant="headline" style={{ color: colors.ink }}>
            My decks
          </Text>
          <Text variant="footnote" numberOfLines={2} style={{ color: colors.ink2 }}>
            {mine}
          </Text>
        </View>
      </Tappable>
      <Tappable onPress={() => router.push({ pathname: '/vocab/decks', params: { tab: 'community' } })} radius={20} style={{ flex: 1 }} surfaceStyle={{ height: 124, backgroundColor: colors.teal, padding: 14, justifyContent: 'space-between', overflow: 'hidden' }} accessibilityRole="button" accessibilityLabel="Decks from other students. Look inside, add the ones you like">
        <View aria-hidden style={{ position: 'absolute', right: -16, bottom: -16, opacity: 0.2 }}>
          <Icon as={Globe2} size={92} color={onHue} strokeWidth={1.5} />
        </View>
        <Icon as={Globe2} size={24} color={onHue} strokeWidth={2} />
        <View>
          <Text variant="headline" style={{ color: onHue }}>
            Community
          </Text>
          <Text variant="footnote" numberOfLines={2} style={{ color: withAlpha(onHue, 0.8) }}>
            Decks other students shared
          </Text>
        </View>
      </Tappable>
    </View>
  );
}
