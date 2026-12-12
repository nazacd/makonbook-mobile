import { router } from 'expo-router';
import { Crown, Radio } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { ArenaCard, ArenaCup, ArenaCupTie } from '@/lib/api/arena';

import { ArenaAvatar, ArLine, AText, Label, Mono, NameLine, Serif } from '../parts';
import { useArena } from '../theme';
import { roundName, running } from './format';
import { Chip, Quiet } from './parts';

// What a cup's page shows of the play itself (the web's Podium, Bracket,
// Groups and Players in screens/arena/Cups.tsx).

/** Gold, silver, bronze: a place's two colours. */
function useMedals(): [string, string][] {
  const { c } = useArena();
  return [
    [c.goldPale, c.gold],
    [c.surface2, c.ink],
    [c.redPale, c.red],
  ];
}

/** To a tie's match: the reader's own being played is their duel, anyone else's is watched; one that is over is reviewed. */
function openTie(t: ArenaCupTie, mine: boolean): void {
  if (!t.match_id) return;
  if (t.status === 'playing') router.push({ pathname: mine ? '/arena/duel/[id]' : '/arena/watch/[id]', params: { id: t.match_id } });
  else router.push({ pathname: '/arena/review/[id]', params: { id: t.match_id } });
}

const playsIn = (t: ArenaCupTie, me: number | undefined) => me != null && (t.p1?.id === me || t.p2?.id === me);
const versus = (t: ArenaCupTie) => `${t.p1?.name ?? 'nobody'} against ${t.p2?.name ?? 'nobody'}`;

export function Podium({ cup }: { cup: ArenaCup }) {
  const { c } = useArena();
  const medals = useMedals();
  const placed = cup.entrants.filter((e) => e.place).sort((a, b) => a.place! - b.place!);
  if (placed.length === 0) return null;
  // Second, first, third, as on a podium.
  const order = [placed[1], placed[0], placed[2]].filter((e) => e != null);
  return (
    <View accessibilityLabel="The podium" style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12, marginTop: 24 }}>
      {order.map((e) => {
        const [bg, ink] = medals[e.place! - 1]!;
        return (
          <View key={e.player.id} accessible accessibilityLabel={`${e.place === 1 ? 'First' : e.place === 2 ? 'Second' : 'Third'}: ${e.player.name}${e.player.teacher ? ', teacher' : ''}`} style={{ width: '30%', maxWidth: 150, alignItems: 'center' }}>
            {e.place === 1 && <Crown size={22} strokeWidth={1.75} color={c.gold} style={{ marginBottom: 4 }} />}
            <ArenaAvatar player={e.player} size={e.place === 1 ? 56 : 44} />
            <View style={{ marginTop: 6, maxWidth: '100%' }}>
              <NameLine player={e.player} size={13} small />
            </View>
            <View style={{ alignSelf: 'stretch', height: e.place === 1 ? 84 : e.place === 2 ? 62 : 46, marginTop: 8, paddingTop: 8, alignItems: 'center', borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: bg }}>
              <Serif size={22} color={ink}>
                {e.place}
              </Serif>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * The knockout. The web lays its rounds out as columns side by side; a phone
 * shows one round at a time, chosen by the chips over it (the round being
 * played to begin with, the final once the cup is over): a tie is then as
 * wide as the screen, and the way to its match is a whole row to press.
 */
export function Bracket({ cup, me }: { cup: ArenaCup; me: number | undefined }) {
  const { c } = useArena();
  const [picked, setPicked] = useState<number | null>(null);
  const knockout = cup.ties.some((t) => t.stage === 'knockout');
  if (!knockout) return <Quiet>The knockout is drawn once the groups are over: the top two of each go through.</Quiet>;
  const rounds: number[] = [];
  for (let r = cup.knockout_from ?? 1; r <= cup.rounds; r++) rounds.push(r);
  const live = running(cup.status) && rounds.includes(cup.round) ? cup.round : null;
  const shown = picked != null && rounds.includes(picked) ? picked : (live ?? (cup.status === 'finished' ? rounds[rounds.length - 1] : rounds[0]) ?? cup.round);
  const ties = cup.ties.filter((t) => t.round === shown);
  return (
    <View>
      {rounds.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Round" style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
          {rounds.map((r) => (
            <Chip key={r} label={roundName(cup, r)} accessibilityLabel={`${roundName(cup, r)}${r === live ? ', being played' : ''}`} on={r === shown} live={r === live} onPress={() => setPicked(r)} />
          ))}
        </ScrollView>
      ) : (
        <Label style={shown === live ? { color: c.green } : undefined}>{roundName(cup, shown)}</Label>
      )}
      <View style={{ gap: 10, marginTop: 12 }}>
        {ties.map((t) => (
          <TieBox key={t.id} tie={t} me={me} />
        ))}
      </View>
      {ties.some((t) => t.forfeit) && (
        <AText size={12} soft style={{ marginTop: 8 }}>
          w/o is a walkover: the other player didn’t come.
        </AText>
      )}
    </View>
  );
}

function TieBox({ tie: t, me }: { tie: ArenaCupTie; me: number | undefined }) {
  const { c } = useArena();
  const mine = playsIn(t, me);
  const done = t.status === 'done';
  const playing = t.status === 'playing';
  const open = (playing || done) && !!t.match_id;
  const foot = (
    <>
      {playing ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Radio size={13} strokeWidth={1.75} color={c.green} />
          <AText size={12} weight="semiBold" color={c.green}>
            Live
          </AText>
        </View>
      ) : (
        <AText size={12} soft>
          Played
        </AText>
      )}
      {open && (
        <AText size={13} weight="bold" color={c.brand}>
          {playing ? (mine ? 'Go' : 'Watch') : 'Review'}
        </AText>
      )}
    </>
  );
  const footStyle = { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: c.line } as const;
  return (
    <View style={{ borderRadius: 6, borderWidth: 1, borderColor: mine ? c.brand : c.line, backgroundColor: c.surface, overflow: 'hidden' }}>
      <TieLine player={t.p1} score={t.score1} won={done && t.winner != null && t.winner === t.p1?.id} tie={t} />
      <ArLine />
      <TieLine player={t.p2} score={t.score2} won={done && t.winner != null && t.winner === t.p2?.id} tie={t} />
      {open ? (
        <Pressable onPress={() => openTie(t, mine)} accessibilityRole="button" accessibilityLabel={playing ? (mine ? 'Go to your match, being played now' : `Watch ${versus(t)}, being played now`) : `Review ${versus(t)}`} style={({ pressed }) => [footStyle, { backgroundColor: pressed ? c.surface2 : 'transparent' }]}>
          {foot}
        </Pressable>
      ) : (
        playing && <View style={footStyle}>{foot}</View>
      )}
    </View>
  );
}

function TieLine({ player, score, won, tie: t }: { player: ArenaCard | null; score: number; won: boolean; tie: ArenaCupTie }) {
  const { c } = useArena();
  const done = t.status === 'done';
  const right = !player ? '' : t.bye ? '' : t.forfeit ? (won ? 'w/o' : '—') : done || t.status === 'playing' ? String(score) : '';
  const nobody = t.bye || (done && !t.p1 !== !t.p2) ? 'bye' : 'to be decided';
  return (
    <View accessible accessibilityLabel={player ? [`${player.name}${player.teacher ? ', teacher' : ''}`, t.forfeit ? (won ? 'walkover' : 'didn’t come') : right, won && 'won'].filter(Boolean).join(', ') : nobody} style={{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, opacity: done && !won ? 0.6 : 1 }}>
      {player ? (
        <>
          <ArenaAvatar player={player} size={24} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <NameLine player={player} weight={won ? 'bold' : 'medium'} small />
          </View>
          {!!right && (
            <Mono size={13} bold={won} color={won ? c.ink : c.soft}>
              {right}
            </Mono>
          )}
        </>
      ) : (
        <AText size={13} soft style={{ fontStyle: 'italic' }}>
          {nobody}
        </AText>
      )}
    </View>
  );
}

const COLS: [key: 'played' | 'won' | 'drawn' | 'lost', head: string][] = [
  ['played', 'P'],
  ['won', 'W'],
  ['drawn', 'D'],
  ['lost', 'L'],
];

/** The groups: each one's table (played, won, drawn, lost, points; the top two go through) and its matches. */
export function Groups({ cup, me }: { cup: ArenaCup; me: number | undefined }) {
  const { c } = useArena();
  return (
    <View style={{ gap: 28 }}>
      {cup.groups.map((g) => (
        <View key={g.name}>
          <View accessibilityRole="header">
            <Serif size={19}>Group {g.name}</Serif>
          </View>
          <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, paddingVertical: 4, paddingHorizontal: 6 }}>
            <AText size={11} weight="semiBold" soft style={{ flex: 1, letterSpacing: 0.6 }}>
              PLAYER
            </AText>
            {COLS.map(([key, head]) => (
              <AText key={key} size={11} weight="semiBold" soft center style={{ width: 28 }}>
                {head}
              </AText>
            ))}
            <AText size={11} weight="semiBold" soft style={{ width: 36, textAlign: 'right', letterSpacing: 0.6 }}>
              PTS
            </AText>
          </View>
          {g.rows.map((r, i) => (
            <View
              key={r.player?.id ?? `row-${i}`}
              accessible
              accessibilityLabel={`${i + 1}, ${r.player?.name ?? 'nobody yet'}: played ${r.played}, won ${r.won}, drawn ${r.drawn}, lost ${r.lost}, ${r.points} points${r.through ? ', goes through' : ''}`}
              style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: r.player != null && r.player.id === me ? c.brandPale : 'transparent' }}>
              <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 }}>
                <Mono size={11} color={r.through ? c.green : c.soft} style={{ width: 12 }}>
                  {i + 1}
                </Mono>
                {r.player ? (
                  <NameLine player={r.player} size={13} weight="medium" small />
                ) : (
                  <AText size={13} soft>
                    —
                  </AText>
                )}
              </View>
              {COLS.map(([key]) => (
                <Mono key={key} size={13} color={c.soft} style={{ width: 28, textAlign: 'center' }}>
                  {r[key]}
                </Mono>
              ))}
              <Mono size={13} bold style={{ width: 36, textAlign: 'right' }}>
                {r.points}
              </Mono>
            </View>
          ))}
          <View style={{ marginTop: 8 }}>
            {cup.ties
              .filter((t) => t.stage === 'group' && t.group === g.name)
              .map((t) => (
                <GroupTie key={t.id} tie={t} me={me} />
              ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/** A group's match on one line: its round, the two players, the score. One being played or played leads to its match. */
function GroupTie({ tie: t, me }: { tie: ArenaCupTie; me: number | undefined }) {
  const { c } = useArena();
  const done = t.status === 'done';
  const playing = t.status === 'playing';
  const mine = playsIn(t, me);
  const result = done ? (t.forfeit ? (t.winner == null ? 'no-show' : 'w/o') : `${t.score1}–${t.score2}`) : playing ? 'live' : 'v';
  const said = `Round ${t.round}: ${versus(t)}, ${done ? (t.forfeit ? (t.winner == null ? 'neither came' : 'a walkover') : `${t.score1} to ${t.score2}`) : playing ? 'being played now' : 'not played yet'}`;
  const line = (
    <>
      <Mono size={12} color={c.soft} style={{ width: 26 }}>
        R{t.round}
      </Mono>
      <AText size={12} numberOfLines={1} color={t.winner != null && t.winner === t.p1?.id ? c.ink : c.soft} style={{ flex: 1 }}>
        {t.p1?.name ?? '—'}
      </AText>
      <Mono size={12} color={playing ? c.green : c.soft}>
        {result}
      </Mono>
      <AText size={12} numberOfLines={1} color={t.winner != null && t.winner === t.p2?.id ? c.ink : c.soft} style={{ flex: 1, textAlign: 'right' }}>
        {t.p2?.name ?? '—'}
      </AText>
    </>
  );
  const row = { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, borderRadius: 6 } as const;
  if ((playing || done) && t.match_id)
    return (
      <Pressable onPress={() => openTie(t, mine)} hitSlop={{ top: 2, bottom: 2 }} accessibilityRole="button" accessibilityLabel={`${said}. ${playing ? (mine ? 'Go to it' : 'Watch it') : 'Review it'}`} style={({ pressed }) => [row, { backgroundColor: pressed ? c.surface2 : 'transparent' }]}>
        {line}
      </Pressable>
    );
  return (
    <View accessible accessibilityLabel={said} style={row}>
      {line}
    </View>
  );
}

/** Who is in the cup, by seed: their group, their place or that they are out, their rating in the cup's subject. */
export function Players({ cup }: { cup: ArenaCup }) {
  const { c } = useArena();
  const medals = useMedals();
  if (cup.entrants.length === 0) return <Quiet>Nobody has joined yet.</Quiet>;
  return (
    <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line }}>
      {cup.entrants.map((e, i) => {
        const medal = e.place ? medals[e.place - 1]! : null;
        const place = e.place === 1 ? '1st' : e.place === 2 ? '2nd' : '3rd';
        return (
          <View key={e.player.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: e.out ? 0.6 : 1 }}>
            <Mono size={12} color={c.soft} style={{ width: 20, textAlign: 'right' }}>
              {e.seed ?? i + 1}
            </Mono>
            <Pressable
              onPress={() => router.push({ pathname: '/arena/players/[id]', params: { id: String(e.player.id) } })}
              accessibilityRole="button"
              accessibilityLabel={[`${e.player.name}${e.player.teacher ? ', teacher' : ''}`, `seed ${e.seed ?? i + 1}`, e.group && `group ${e.group}`, e.place ? place : e.out && 'out', `rated ${e.rating}`, 'see their page'].filter(Boolean).join(', ')}
              style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}>
              <ArenaAvatar player={e.player} size={28} />
              <NameLine player={e.player} small />
            </Pressable>
            {!!e.group && (
              <AText size={12} soft>
                Group {e.group}
              </AText>
            )}
            {medal ? (
              <View style={{ borderRadius: 4, paddingHorizontal: 6, backgroundColor: medal[0] }}>
                <AText size={11} weight="bold" color={medal[1]} style={{ lineHeight: 20 }}>
                  {place}
                </AText>
              </View>
            ) : (
              e.out && (
                <AText size={12} soft>
                  out
                </AText>
              )
            )}
            <Mono size={13} style={{ width: 44, textAlign: 'right' }}>
              {e.rating}
            </Mono>
          </View>
        );
      })}
    </View>
  );
}
