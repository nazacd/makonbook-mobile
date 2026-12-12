import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, Check, Eye, Flag, Flame, MessageSquare, Share2, Swords, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Challenge } from '@/components/arena/Challenge';
import { ArBtn, ArCard, ArenaAvatar, ArenaPage, ArIconBtn, AText, kindLabel, Label, Mono, Muted, NameLine, Seg, Serif, SubjectIcon, TeacherBadge, TierEmblem, TierPill } from '@/components/arena/parts';
import { Activity, RatingHistory } from '@/components/arena/social/charts';
import { Lines, Note, RowBtn, SquareBtn, usePull } from '@/components/arena/social/parts';
import { ReportPlayer } from '@/components/arena/social/Report';
import { useArena } from '@/components/arena/theme';
import { useAppConfig } from '@/lib/api/accounts';
import { arenaKey, FORMAT_LABEL, SUBJECT_LABEL, useArenaHistory, useArenaProfile, useBefriend, useBlock, useSaveArenaSettings, useUnblock, useUnfriend, type ArenaMatchSummary, type ArenaProfile, type ArenaSeat, type ArenaSettings } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';
import { useGamification } from '@/lib/api/gamification';
import { confirm } from '@/lib/confirm';
import { usePerson } from '@/lib/practice/hooks';

// A player's page (the API's spec 32.10; the web's screens/arena/Player):
// ratings, record, rating history, the last 26 weeks, match history; on one's
// own page, the two settings; on another's, what the reader can do with them.

export default function ArenaPlayer() {
  const { c } = useArena();
  const { id = 'me' } = useLocalSearchParams<{ id: string }>();
  const profile = useArenaProfile(id);
  const queryClient = useQueryClient();
  const person = usePerson();
  // The page and its match history, both under the player's key.
  const [pulling, pull] = usePull(() => queryClient.invalidateQueries({ queryKey: [...arenaKey(person), 'player', id] }));
  const p = profile.data;
  return (
    <ArenaPage title={p?.me || id === 'me' ? 'Your Arena page' : 'Player'} refreshing={pulling} onRefresh={pull}>
      {p ? (
        <Page p={p} id={id} />
      ) : profile.isError ? (
        <View style={{ paddingVertical: 36, gap: 16, alignItems: 'center' }}>
          <AText center color={c.red}>
            {describeError(profile.error)}
          </AText>
          <RowBtn label="Try again" onPress={() => void profile.refetch()} />
        </View>
      ) : (
        <Muted>Loading…</Muted>
      )}
    </ArenaPage>
  );
}

function Page({ p, id }: { p: ArenaProfile; id: string }) {
  const { c } = useArena();
  const xp = useGamification(p.me && !p.player.teacher).data;
  const origin = useAppConfig().data?.web_origin || 'https://sat.makonbook.uz';
  // The web copies the page's link; a phone hands it to the system's share sheet.
  const share = () => void Share.share({ message: `${origin}/arena/players/${p.player.id}` }).catch(() => {});
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <ArenaAvatar player={p.player} size={56} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ flexShrink: 1 }} accessibilityRole="header">
              <Serif size={30} numberOfLines={2}>
                {p.player.name}
              </Serif>
            </View>
            <ArIconBtn icon={Share2} label="Share a link to this page" onPress={share} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2 }}>
            {p.player.teacher && <TeacherBadge />}
            {!!p.player.username && <AText soft>@{p.player.username}</AText>}
            {xp && <AText soft>Level {xp.level}</AText>}
            {xp && xp.streak.current > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Flame size={13} strokeWidth={1.75} color={c.gold} />
                <AText color={c.gold}>{xp.streak.current}-day streak</AText>
              </View>
            )}
          </View>
        </View>
      </View>
      {!p.me && <Actions p={p} />}
      {p.settings && <Settings s={p.settings} />}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 24 }}>
        {p.ratings.map((r) => (
          <View key={r.subject} accessible accessibilityLabel={`${SUBJECT_LABEL[r.subject]}: rating ${r.rating}, ${r.tier}, ${r.rank ? `place ${r.rank}` : 'unranked'}`} style={{ flex: 1, borderRadius: 8, borderWidth: 1, borderColor: c.line, overflow: 'hidden', padding: 14 }}>
            <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
              <Defs>
                <LinearGradient id="tint" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={c.brandPale} stopOpacity={1} />
                  <Stop offset="1" stopColor={c.brandPale} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#tint)" />
            </Svg>
            <View style={{ position: 'absolute', top: 10, right: 10, opacity: 0.9 }}>
              <TierEmblem tier={r.tier} size={44} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <SubjectIcon subject={r.subject} size={13} />
              <Label>{SUBJECT_LABEL[r.subject]}</Label>
            </View>
            <Serif size={40} style={{ marginTop: 4, letterSpacing: -1 }}>
              {r.rating}
            </Serif>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <TierPill tier={r.tier} emblem={0} />
              <AText soft size={12}>
                {r.rank ? `#${r.rank}` : 'Unranked'}
              </AText>
            </View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 10, borderRadius: 8, borderWidth: 1, borderColor: c.line }}>
        {(
          [
            ['Wins', p.record.wins],
            ['Losses', p.record.losses],
            ['Draws', p.record.draws],
            ['Streak', p.record.streak],
          ] as const
        ).map(([label, n], i) => (
          <View key={label} accessible accessibilityLabel={`${label}: ${n}`} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 12, borderLeftWidth: i > 0 ? 1 : 0, borderLeftColor: c.line }}>
            <Serif size={24}>{n}</Serif>
            <Label style={{ fontSize: 10 }}>{label}</Label>
          </View>
        ))}
      </View>
      <RatingHistory history={p.history} />
      <Activity activity={p.activity} since={p.since} />
      <Matches id={id} />
    </View>
  );
}

/** One's own two settings: saved as they are changed. Mounted only with the settings the server holds (they come with the page). */
function Settings({ s }: { s: ArenaSettings }) {
  const save = useSaveArenaSettings();
  const [v, setV] = useState(s);
  const change = (n: ArenaSettings) => {
    setV(n);
    save.mutate(n);
  };
  return (
    <ArCard style={{ marginTop: 24 }}>
      <AText weight="semiBold">Who can challenge you</AText>
      <Seg
        label="Who can challenge you"
        style={{ marginTop: 8 }}
        value={v.challenge}
        onChange={(challenge) => change({ ...v, challenge })}
        options={[
          { value: 'everyone', label: 'Everyone' },
          { value: 'friends', label: 'Friends' },
          { value: 'nobody', label: 'No one' },
        ]}
      />
      <AText weight="semiBold" style={{ marginTop: 16 }}>
        Show my duels on Live
      </AText>
      <Seg
        label="Show my duels on Live"
        style={{ marginTop: 8 }}
        value={v.show_live ? 'on' : 'off'}
        onChange={(x) => change({ ...v, show_live: x === 'on' })}
        options={[
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ]}
      />
      <AText soft size={12} style={{ marginTop: 8 }}>
        Off: your duels stay off the public list. Cup matches are always public.
      </AText>
      {save.isError && <Note>{describeError(save.error)}</Note>}
    </ArCard>
  );
}

function Matches({ id }: { id: string }) {
  const { c } = useArena();
  const history = useArenaHistory(id);
  const list = history.data?.pages.flat() ?? [];
  return (
    <View style={{ marginTop: 24 }}>
      <View accessibilityRole="header" style={{ marginBottom: 8 }}>
        <AText weight="semiBold">Match history</AText>
      </View>
      {history.isPending ? (
        <Muted>Loading…</Muted>
      ) : history.isError && list.length === 0 ? (
        <Note style={{ marginTop: 0 }}>{describeError(history.error)}</Note>
      ) : list.length === 0 ? (
        <View style={{ borderRadius: 8, borderWidth: 1, borderColor: c.line, paddingVertical: 32 }}>
          <AText soft size={13} center>
            No matches yet.
          </AText>
        </View>
      ) : (
        <Lines>
          {list.map((m) => (
            <MatchRow key={m.id} m={m} />
          ))}
        </Lines>
      )}
      {history.hasNextPage ? (
        <ArBtn label={history.isFetchingNextPage ? 'Loading…' : 'More'} accessibilityLabel="More matches" disabled={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} style={{ marginTop: 12 }} />
      ) : list.length > 0 ? (
        <AText soft size={12} center style={{ marginTop: 12 }}>
          End of history
        </AText>
      ) : null}
      {history.isError && list.length > 0 && <Note>{describeError(history.error)}</Note>}
    </View>
  );
}

function MatchRow({ m }: { m: ArenaMatchSummary }) {
  const { c } = useArena();
  const seats = m.seats as [ArenaSeat, ArenaSeat];
  const me = seats[m.you - 1]!;
  const them = seats[2 - m.you]!;
  const tone = m.outcome === 'win' ? c.green : m.outcome === 'loss' ? c.red : c.soft;
  const word = m.outcome === 'win' ? 'Won' : m.outcome === 'loss' ? 'Lost' : 'Draw';
  const what = [`${SUBJECT_LABEL[m.subject]} ${FORMAT_LABEL[m.format]}`, kindLabel(m.kind)].filter((x): x is string => !!x);
  const when = new Date(m.finished_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const rival = them.player?.name ?? them.bot?.name ?? 'A former player';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/arena/review/[id]', params: { id: m.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${word} ${me.total} to ${them.total} against ${rival}${them.bot ? ', a bot' : ''}. ${what.join(', ')}, ${when}. Open the review`}
      style={({ pressed }) => ({ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingVertical: 10, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
      <AText size={12} weight="bold" color={tone} style={{ width: 40, textTransform: 'uppercase' }}>
        {word}
      </AText>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
          {what.map((x) => (
            <AText key={x} soft size={13}>
              {x}
            </AText>
          ))}
          <Mono size={12} color={c.soft}>
            {me.total}–{them.total}
          </Mono>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <AText>vs</AText>
          <ArenaAvatar player={them.player} bot={them.bot} size={16} />
          <NameLine player={them.player} bot={them.bot} weight="medium" small />
        </View>
      </View>
      <AText soft size={12}>
        {when}
      </AText>
    </Pressable>
  );
}

/** What the reader can do with another player. */
function Actions({ p }: { p: ArenaProfile }) {
  const { c } = useArena();
  const befriend = useBefriend();
  const unfriend = useUnfriend();
  const block = useBlock();
  const unblock = useUnblock();
  const [challenge, setChallenge] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const id = p.player.id;
  const name = p.player.name;
  const err = befriend.error ?? unfriend.error ?? block.error ?? unblock.error;
  if (p.blocked)
    return (
      <View style={{ marginTop: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 8, borderWidth: 1, borderColor: c.line, paddingHorizontal: 16, paddingVertical: 10 }}>
          <AText soft style={{ flex: 1 }}>
            You blocked {name}.
          </AText>
          <RowBtn label="Unblock" accessibilityLabel={`Unblock ${name}`} busy={unblock.isPending} onPress={() => unblock.mutate(id)} />
        </View>
        {!!err && <Note>{describeError(err)}</Note>}
      </View>
    );
  return (
    <View style={{ marginTop: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {p.relation === 'none' && <RowBtn icon={UserPlus} label="Add friend" accessibilityLabel={`Add ${name} as a friend`} busy={befriend.isPending} onPress={() => befriend.mutate(id)} />}
        {p.relation === 'incoming' && <RowBtn solid icon={Check} label="Accept request" accessibilityLabel={`Accept ${name}'s friend request`} busy={befriend.isPending} onPress={() => befriend.mutate(id)} />}
        {p.relation === 'requested' && <RowBtn label="Requested" accessibilityLabel="Requested. Cancel the request" busy={unfriend.isPending} onPress={() => unfriend.mutate(id)} />}
        {p.relation === 'friends' && (
          <RowBtn
            icon={Check}
            label="Friends"
            tone={c.green}
            accessibilityLabel={`Friends. Remove ${name} from your friends`}
            onPress={() => confirm({ title: 'Remove friend', message: `Remove ${name} from your friends?`, confirm: 'Remove', destructive: true, onConfirm: () => unfriend.mutate(id) })}
          />
        )}
        {p.playing ? (
          <RowBtn icon={Eye} label="Watch" accessibilityLabel={`Watch ${name} play`} onPress={() => router.push({ pathname: '/arena/watch/[id]', params: { id: p.playing! } })} />
        ) : p.can_challenge ? (
          <RowBtn icon={Swords} label="Challenge" accessibilityLabel={`Challenge ${name}`} onPress={() => setChallenge(true)} />
        ) : null}
        {p.relation === 'friends' && <RowBtn icon={MessageSquare} label="Message" accessibilityLabel={`Message ${name}`} onPress={() => router.push({ pathname: '/arena/chat/[channel]', params: { channel: `dm-${id}` } })} />}
        <View style={{ flexDirection: 'row', gap: 6, marginLeft: 'auto' }}>
          <SquareBtn icon={Flag} label={reported ? 'Reported' : 'Report this player'} disabled={reported} onPress={() => setReporting(true)} />
          <SquareBtn
            icon={Ban}
            label="Block this player"
            onPress={() => confirm({ title: `Block ${name}?`, message: 'They can’t challenge or message you, and you won’t see their messages.', confirm: 'Block', destructive: true, onConfirm: () => block.mutate(id) })}
          />
        </View>
      </View>
      {p.online && !p.playing && <Note tone="green">Online now</Note>}
      {reported && <Note tone="soft">Reported. The office will look at it.</Note>}
      {!!err && <Note>{describeError(err)}</Note>}
      {challenge && <Challenge to={p.player} onClose={() => setChallenge(false)} />}
      {reporting && (
        <ReportPlayer
          player={p.player}
          onClose={() => setReporting(false)}
          onSent={() => {
            setReporting(false);
            setReported(true);
          }}
        />
      )}
    </View>
  );
}
