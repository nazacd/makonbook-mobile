import { Image, type ImageSource } from 'expo-image';
import { router, usePathname } from 'expo-router';
import { ArrowRight, Award, BookOpen, Bot, Eye, Flame, Hourglass, Sigma, Users, Zap, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { CupBanner } from '@/components/arena/CupBanner';
import { ArBtn, ArenaPage, ArSwitch, ART, ArtBanner, AText, Label, mmss, Mono, Muted, Seg, Serif, StreamNotice, SubjectIcon, TierEmblem } from '@/components/arena/parts';
import { Topics, usePrefs } from '@/components/arena/Setup';
import { useArena } from '@/components/arena/theme';
import { SUBJECT_LABEL, useArenaMe, useJoinQueue, useQueueStatus, type ArenaMe } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { useGamification } from '@/lib/api/gamification';

// Play (the API's spec 32.5; the web's screens/arena/Lobby): the rating, the
// choices, the three time controls (a row starts the search at once), other
// ways to play, and who is around. Live is not a tab on the phone: its tile
// and the footer's line are the ways to it.

const FORMAT_ICON = { bullet: Zap, blitz: Flame, rapid: Hourglass } as const;

// White type over the pictures, in both themes.
const WHITE = '#ffffff';
const WHITE_SOFT = 'rgba(255,255,255,0.72)';
const GOLD = '#f2c86b';

export default function ArenaLobby() {
  const { c } = useArena();
  const me = useArenaMe();
  const [pulled, setPulled] = useState(false);
  const { refetch } = me;
  const refresh = () => {
    setPulled(true);
    void refetch().finally(() => setPulled(false));
  };
  return (
    <ArenaPage tab="play" refreshing={pulled} onRefresh={refresh}>
      <StreamNotice />
      {me.data ? (
        <Lobby m={me.data} />
      ) : me.isError ? (
        <View style={{ alignItems: 'center', gap: 16, paddingVertical: 36 }}>
          <AText color={c.red} center>
            {describeError(me.error)}
          </AText>
          <ArBtn small label="Try again" busy={me.isFetching} onPress={() => void refetch()} />
        </View>
      ) : (
        <Muted>Loading…</Muted>
      )}
    </ArenaPage>
  );
}

function Lobby({ m }: { m: ArenaMe }) {
  const { c } = useArena();
  const { refetch } = useArenaMe();
  const [prefs, setPrefs] = usePrefs();
  const join = useJoinQueue();
  const xp = useGamification(!m.player.teacher).data;
  const searching = useQueueStatus().data?.searching ?? false;
  const rating = m.ratings.find((r) => r.subject === prefs.subject);
  // Where the reader is by the time a request answers.
  const pathname = usePathname();
  const where = useRef(pathname);
  useEffect(() => {
    where.current = pathname;
  }, [pathname]);
  const toDuel = (id: string) => router.push({ pathname: '/arena/duel/[id]', params: { id } });

  const play = (format: 'bullet' | 'blitz' | 'rapid') => {
    join.mutate(
      { subject: prefs.subject, format, best_of: prefs.bestOf, ranked: prefs.ranked, topics: prefs.topics, bots: prefs.bots },
      {
        onSuccess: (st) => {
          if (!st.match_id) return router.push('/arena/search');
          // Found at once. The Arena's layout goes to the duel when the stream says so; if it has not (the stream is down), go.
          const id = st.match_id;
          setTimeout(() => {
            if (where.current === '/arena') toDuel(id);
          }, 400);
        },
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'in_match')
            void refetch().then((r) => {
              if (r.data?.playing) toDuel(r.data.playing);
            });
        },
      },
    );
  };

  return (
    <View>
      {m.playing ? (
        <BackToIt label="You’re in a match" onPress={() => toDuel(m.playing!)} />
      ) : (
        // Left by the back gesture, the search goes on (the layout opens the duel it finds from here too).
        searching && <BackToIt label="Finding an opponent" onPress={() => router.push('/arena/search')} />
      )}
      {m.cup && !m.playing && (
        <View style={{ marginBottom: 20 }}>
          <CupBanner cup={m.cup} />
        </View>
      )}

      {rating && (
        <View accessible accessibilityLabel={`${SUBJECT_LABEL[prefs.subject]} rating ${rating.rating}, ${rating.tier}. Rank ${rating.rank ? `number ${rating.rank}` : 'none yet'}${xp ? `. Level ${xp.level}` : ''}${xp && xp.streak.current > 0 ? `. ${xp.streak.current}-day streak` : ''}${m.player.teacher ? '. You play as a teacher' : ''}`}>
          <ArtBanner art={ART.lobby}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <SubjectIcon subject={prefs.subject} size={14} color={WHITE_SOFT} />
              <Label style={{ color: WHITE_SOFT, fontSize: 12 }}>{SUBJECT_LABEL[prefs.subject]} rating</Label>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2 }}>
              <Serif size={72} color={WHITE} style={{ letterSpacing: -2.5, lineHeight: 76 }}>
                {rating.rating}
              </Serif>
              <View style={{ alignItems: 'center' }}>
                <TierEmblem tier={rating.tier} size={44} />
                <Label style={{ color: 'rgba(255,255,255,0.82)', fontSize: 10, letterSpacing: 1.2 }}>{rating.tier}</Label>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 4, marginTop: 10 }}>
              <Figure label="Rank" value={rating.rank ? `#${rating.rank}` : 'none yet'} />
              {xp && <Figure label="Level" value={String(xp.level)} />}
              {xp && xp.streak.current > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Flame size={14} color={GOLD} />
                  <AText color={GOLD}>{xp.streak.current}-day streak</AText>
                </View>
              )}
              {m.player.teacher && <AText color={GOLD}>You play as a teacher</AText>}
            </View>
          </ArtBanner>
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24 }}>
        <Seg
          label="Subject"
          style={{ flex: 1 }}
          value={prefs.subject}
          onChange={(subject) => setPrefs({ subject, topics: [] })}
          options={[
            { value: 'math', label: 'Math', icon: Sigma },
            { value: 'english', label: 'English', icon: BookOpen },
          ]}
        />
        <ArSwitch on={prefs.ranked} onChange={(ranked) => setPrefs({ ranked })} label="Ranked">
          <AText weight="semiBold">Ranked</AText>
        </ArSwitch>
      </View>

      <Topics subject={prefs.subject} chosen={prefs.topics} onChange={(topics) => setPrefs({ topics })} />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 8 }}>
        <AText soft style={{ flexShrink: 1 }}>
          Bot if nobody is found
        </AText>
        <ArSwitch on={prefs.bots} onChange={(bots) => setPrefs({ bots })} label="Bot if nobody is found">
          <AText soft style={{ minWidth: 24 }}>
            {prefs.bots ? 'On' : 'Off'}
          </AText>
        </ArSwitch>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 }}>
        <AText soft style={{ flexShrink: 1 }}>
          Format length
        </AText>
        <Seg
          small
          label="Format length"
          style={{ width: 200 }}
          value={prefs.bestOf}
          onChange={(bestOf) => setPrefs({ bestOf })}
          options={[
            { value: 1, label: 'Single' },
            { value: 3, label: 'Best of 3' },
          ]}
        />
      </View>

      <View style={{ marginTop: 20, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line }}>
        {m.formats.map((f, i) => {
          const I = FORMAT_ICON[f.code];
          return (
            <Pressable
              key={f.code}
              disabled={join.isPending}
              onPress={() => play(f.code)}
              accessibilityRole="button"
              accessibilityState={{ disabled: join.isPending, busy: join.isPending }}
              accessibilityLabel={`${f.name}: ${f.blurb}. ${f.questions} questions, ${mmss(f.seconds)} each. Find an opponent`}
              style={({ pressed }) => ({ minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4, paddingVertical: 10, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: c.line, backgroundColor: pressed ? c.surface2 : 'transparent', opacity: join.isPending ? 0.6 : 1 })}>
              <I size={19} strokeWidth={1.5} color={c.brand} />
              <View style={{ flex: 1 }}>
                <Serif size={21}>{f.name}</Serif>
                <AText soft>{f.blurb}</AText>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Mono size={16}>{mmss(f.seconds)}</Mono>
                <AText soft size={12}>
                  {f.questions} questions
                </AText>
              </View>
              <ArrowRight size={16} color={c.soft} />
            </Pressable>
          );
        })}
      </View>
      {join.isError && !(join.error instanceof ApiError && join.error.code === 'in_match') && (
        <AText color={c.red} style={{ marginTop: 12 }}>
          {describeError(join.error)}
        </AText>
      )}

      <View style={{ gap: 10, marginTop: 24 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <ArtTile art={ART.rooms} icon={Users} title="Play a friend" sub="A room and its code" onPress={() => router.push('/arena/rooms')} />
          {/* Cups is a tab: it takes Play's place. */}
          <ArtTile art={ART.cups} icon={Award} title="Cups" sub="Tournaments, live" onPress={() => router.replace('/arena/cups')} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <ArtTile art={ART.bots} icon={Bot} title="Play a bot" sub="Thirty to choose from" onPress={() => router.push('/arena/bots')} />
          <ArtTile art={ART.live} icon={Eye} title="Watch live" sub="Duels being played" live={m.live} onPress={() => router.push('/arena/live')} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16 }}>
        <Pressable onPress={() => router.push('/arena/live')} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${m.online} online, ${m.live} ${m.live === 1 ? 'duel' : 'duels'} live. Watch live`} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          {/* The web's dot pings; here it is still. */}
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.green }} />
          <AText soft size={12}>
            {m.online} online, {m.live} {m.live === 1 ? 'duel' : 'duels'} live
          </AText>
        </Pressable>
        <Mono size={12} color={c.soft}>
          {m.record.wins}W {m.record.losses}L {m.record.draws}D
        </Mono>
      </View>
    </View>
  );
}

/** Something of the reader's is going on elsewhere in the Arena: a line, and the way back to it. */
function BackToIt({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useArena();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}. Back to it`} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 20, borderRadius: 8, borderWidth: 1, borderColor: c.brand, backgroundColor: c.brandPale, paddingHorizontal: 16, paddingVertical: 10, opacity: pressed ? 0.85 : 1 })}>
      <AText weight="semiBold">{label}</AText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <AText weight="semiBold" color={c.brand}>
          Back to it
        </AText>
        <ArrowRight size={15} color={c.brand} />
      </View>
    </Pressable>
  );
}

/** A word and its figure on the rating card: "Rank #12". */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
      <AText color={WHITE_SOFT}>{label}</AText>
      <Serif size={16} color={WHITE}>
        {value}
      </Serif>
    </View>
  );
}

/** Another way to play, as a picture card: its page's art, the title over it. `live`: how many duels are on, for the way to Live. */
function ArtTile({ art, icon: I, title, sub, live, onPress }: { art: ImageSource; icon: LucideIcon; title: string; sub: string; live?: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}: ${sub}${live ? `, ${live} now` : ''}`} style={({ pressed }) => ({ flex: 1, height: 118, justifyContent: 'flex-end', borderRadius: 10, overflow: 'hidden', backgroundColor: '#120c1d', padding: 14, opacity: pressed ? 0.88 : 1 })}>
      <Image source={art} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" contentPosition={{ left: '75%', top: '50%' }} aria-hidden />
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
        <Defs>
          <LinearGradient id="tile" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor="#0d0816" stopOpacity={0.95} />
            <Stop offset="0.5" stopColor="#0d0816" stopOpacity={0.45} />
            <Stop offset="1" stopColor="#0d0816" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#tile)" />
      </Svg>
      {!!live && (
        <View style={{ position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 4, backgroundColor: 'rgba(13,8,22,0.72)', paddingHorizontal: 7, paddingVertical: 2 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#7cc080' }} />
          <AText size={11} weight="bold" color={WHITE}>
            {live} live
          </AText>
        </View>
      )}
      <I size={17} strokeWidth={1.75} color="#c9b6ff" />
      <AText size={15} weight="semiBold" color={WHITE} numberOfLines={1} style={{ marginTop: 6 }}>
        {title}
      </AText>
      <AText size={12} color={WHITE_SOFT} numberOfLines={1}>
        {sub}
      </AText>
    </Pressable>
  );
}
