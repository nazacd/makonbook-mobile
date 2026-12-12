import { Crown, Hash, Lock, Plus, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { cupError, metaOf, openCup, running, untilText, useLeft } from '@/components/arena/cups/format';
import { MakeCup } from '@/components/arena/cups/MakeCup';
import { LiveDot, OfficialBadge, Quiet, Section } from '@/components/arena/cups/parts';
import { ART, ArBtn, ArenaPage, ArtBanner, AText, Mono, Muted, Seg, Serif } from '@/components/arena/parts';
import { ArField, ArSheet } from '@/components/arena/sheet';
import { arenaFonts, useArena } from '@/components/arena/theme';
import { CUP_STATUS_LABEL, useCups, useJoinCupByCode, type ArenaCupSummary } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';

// Cups (the API's spec 32.12; the web's screens/arena/Cups): tournaments any
// player makes, played live, round by round. This is the list (being played,
// starting soon, finished this week; all, official or the reader's own), with
// the ways in: make one, or join one by its code (each a sheet). The server runs every
// round; the list is read again every twenty seconds.

type Filter = 'all' | 'official' | 'mine';

export default function ArenaCups() {
  const { c } = useArena();
  const cups = useCups();
  const [filter, setFilter] = useState<Filter>('all');
  const [making, setMaking] = useState(false);
  const [joining, setJoining] = useState(false);
  const [pulling, setPulling] = useState(false);
  const list = (cups.data?.cups ?? []).filter((cup) => (filter === 'official' ? cup.official : filter === 'mine' ? cup.mine || cup.joined : true));
  const playing = list.filter((cup) => running(cup.status));
  const soon = list.filter((cup) => cup.status === 'registration');
  const done = list.filter((cup) => cup.status === 'finished');
  const pull = () => {
    setPulling(true);
    cups
      .refetch()
      .catch(() => {})
      .then(() => setPulling(false));
  };
  return (
    <ArenaPage tab="cups" refreshing={pulling} onRefresh={pull}>
      <ArtBanner art={ART.cups} title="Cups" sub="Tournaments played live, round by round. Join one before it starts." />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 20 }}>
        <ArBtn solid icon={Plus} label="Make a cup" onPress={() => setMaking(true)} style={{ flex: 1, paddingHorizontal: 12 }} />
        <ArBtn icon={Hash} label="Join by code" accessibilityLabel="Join a cup by its code" onPress={() => setJoining(true)} style={{ flex: 1, paddingHorizontal: 12 }} />
      </View>
      <Seg
        small
        style={{ marginTop: 20 }}
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'official', label: 'Official' },
          { value: 'mine', label: 'Yours' },
        ]}
      />
      {cups.isPending ? (
        <Muted>Loading…</Muted>
      ) : cups.isError && !cups.data ? (
        <View style={{ paddingVertical: 36 }} accessibilityRole="alert">
          <AText color={c.red} center>
            {describeError(cups.error)}
          </AText>
        </View>
      ) : list.length === 0 ? (
        <Quiet style={{ marginTop: 24 }}>{filter === 'mine' ? 'You haven’t made or joined a cup yet.' : 'No cups right now. Make the first one.'}</Quiet>
      ) : (
        <>
          {playing.length > 0 && (
            <Section title="Being played">
              <CupRows cups={playing} />
            </Section>
          )}
          {soon.length > 0 && (
            <Section title="Starting soon">
              <CupRows cups={soon} />
            </Section>
          )}
          {done.length > 0 && (
            <Section title="Finished this week">
              <CupRows cups={done} />
            </Section>
          )}
        </>
      )}
      {making && <MakeCup onClose={() => setMaking(false)} />}
      {joining && <JoinByCode onClose={() => setJoining(false)} />}
    </ArenaPage>
  );
}

/**
 * A cup's six-character code, typed in; a cup with a password then asks for
 * it. On the web the code's field is on the page; here it is a sheet, which
 * stays above the keyboard on every phone.
 */
function JoinByCode({ onClose }: { onClose: () => void }) {
  const { c } = useArena();
  const join = useJoinCupByCode();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const needsPassword = join.error instanceof ApiError && join.error.code === 'wrong_password';
  const submit = () => {
    if (!code.trim() || join.isPending) return;
    join.mutate(
      { code: code.trim(), password },
      {
        onSuccess: (cup) => {
          onClose();
          openCup(cup.id);
        },
      },
    );
  };
  const error = !join.isError ? null : join.error instanceof ApiError && join.error.code === 'no_cup' ? 'No cup with that code.' : needsPassword ? (password ? 'That password isn’t right.' : 'This cup has a password.') : cupError(join.error);
  return (
    <ArSheet title="Join by code" onClose={onClose} footer={<ArBtn solid label="Join" accessibilityLabel="Join the cup with this code" disabled={!code.trim() || join.isPending} onPress={submit} />}>
      <View style={{ gap: 8 }}>
        <ArField
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase().slice(0, 6))}
          maxLength={6}
          autoFocus
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={submit}
          placeholder="CUP CODE"
          accessibilityLabel="Cup code"
          style={{ height: 48, borderRadius: 8, textAlign: 'center', fontFamily: arenaFonts.mono, fontSize: 16, letterSpacing: 3 }}
        />
        {needsPassword && <ArField value={password} onChangeText={setPassword} secureTextEntry autoFocus autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={submit} placeholder="Password" accessibilityLabel="The cup’s password" style={{ height: 48, borderRadius: 8 }} />}
        {!!error && (
          <View accessibilityRole="alert">
            <AText size={13} color={c.red}>
              {error}
            </AText>
          </View>
        )}
      </View>
    </ArSheet>
  );
}

function CupRows({ cups }: { cups: ArenaCupSummary[] }) {
  const { c } = useArena();
  return (
    <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line }}>
      {cups.map((cup, i) => (
        <Pressable
          key={cup.id}
          onPress={() => openCup(cup.id)}
          accessibilityRole="button"
          accessibilityLabel={[cup.name, cup.official && 'official', cup.has_password && 'has a password', metaOf(cup), `${cup.players} of ${cup.size} joined`, cup.joined && 'you’re in', CUP_STATUS_LABEL[cup.status]].filter(Boolean).join(', ')}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 4, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
          <Trophy size={19} strokeWidth={1.5} color={cup.official ? c.gold : c.brand} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Serif size={19} numberOfLines={1} style={{ flexShrink: 1 }}>
                {cup.name}
              </Serif>
              {cup.official && <OfficialBadge />}
              {cup.has_password && <Lock size={13} strokeWidth={1.75} color={c.soft} />}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
              <AText size={13} soft>
                {metaOf(cup)}
              </AText>
              <AText size={13} soft>
                {cup.players} of {cup.size} joined
              </AText>
              {cup.joined && (
                <AText size={13} weight="semiBold" color={c.brand}>
                  You’re in
                </AText>
              )}
            </View>
          </View>
          <CupWhen cup={cup} />
        </Pressable>
      ))}
    </View>
  );
}

/** Where a cup stands, at the row's end: the time to its start, its round, or who won it. */
function CupWhen({ cup }: { cup: ArenaCupSummary }) {
  const { c } = useArena();
  const left = useLeft(cup.status === 'registration' ? cup.starts_at : null, 1000);
  if (cup.status === 'registration')
    return (
      <View style={{ alignItems: 'flex-end' }}>
        <Mono size={14}>{left > 0 ? untilText(left) : 'now'}</Mono>
        <AText size={11} soft>
          to start
        </AText>
      </View>
    );
  if (running(cup.status))
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <LiveDot />
        <AText size={12} weight="semiBold" color={c.green}>
          Round {cup.round}
        </AText>
      </View>
    );
  if (cup.winner)
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '40%' }}>
        <Crown size={13} strokeWidth={1.75} color={c.gold} />
        <AText size={12} soft numberOfLines={1} style={{ flexShrink: 1 }}>
          {cup.winner.name}
        </AText>
      </View>
    );
  return (
    <AText size={12} soft>
      {CUP_STATUS_LABEL[cup.status]}
    </AText>
  );
}
