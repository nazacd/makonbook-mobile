import { router } from 'expo-router';
import { Eye } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { ART, ArenaAvatar, ArenaPage, ArtBanner, AText, kindLabel, Label, Mono, Muted, NameLine, seatName, Serif, toLobby } from '@/components/arena/parts';
import { Note, usePull } from '@/components/arena/social/parts';
import { useArena } from '@/components/arena/theme';
import { FORMAT_LABEL, SUBJECT_LABEL, useLive, type ArenaLiveMatch, type ArenaSeat } from '@/lib/api/arena';
import { describeError } from '@/lib/api/errors';

// Live (the API's spec 32.8; the web's screens/arena/Live): matches being
// played whose players allow it. No camera: a match is watched as it happens,
// question by question, with its chat. The list is read again every ten
// seconds (useLive).

export default function ArenaLiveList() {
  const { c } = useArena();
  const live = useLive();
  const [pulling, pull] = usePull(() => live.refetch());
  const list = live.data;
  return (
    <ArenaPage title="Live" refreshing={pulling} onRefresh={pull}>
      <ArtBanner art={ART.live} title="Live" sub="Matches being played right now. Watch one, and talk in its chat." />
      <View style={{ marginTop: 24 }}>
        {!list ? (
          live.isError ? (
            <Note style={{ marginTop: 0 }}>{describeError(live.error)}</Note>
          ) : (
            <Muted>Loading…</Muted>
          )
        ) : list.length === 0 ? (
          <View style={{ borderRadius: 8, borderWidth: 1, borderColor: c.line, paddingVertical: 40, paddingHorizontal: 16, alignItems: 'center' }}>
            <Serif size={22} style={{ textAlign: 'center' }}>
              Nobody’s playing right now.
            </Serif>
            <Pressable onPress={toLobby} accessibilityRole="link" accessibilityLabel="Be the first: to Play" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
              <AText weight="semiBold" color={c.brand}>
                Be the first
              </AText>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {list.map((m) => (
              <LiveCard key={m.id} m={m} />
            ))}
          </View>
        )}
      </View>
    </ArenaPage>
  );
}

function LiveCard({ m }: { m: ArenaLiveMatch }) {
  const { c } = useArena();
  const seats = m.seats as [ArenaSeat, ArenaSeat];
  const what = [`${SUBJECT_LABEL[m.subject]} ${FORMAT_LABEL[m.format]}`, kindLabel(m.kind)].filter((x): x is string => !!x);
  const where = `${m.best_of === 3 ? `Game ${m.game}, question` : 'Question'} ${m.index + 1} of ${m.count}`;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/arena/watch/[id]', params: { id: m.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Watch ${seatName(seats[0])} ${seats[0].points}, ${seatName(seats[1])} ${seats[1].points}. ${what.join(', ')}. ${where}. ${m.spectators} watching`}
      style={({ pressed }) => ({ borderRadius: 8, borderWidth: 1, borderColor: pressed ? c.brand : c.line, backgroundColor: pressed ? c.surface2 : c.surface, padding: 16 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
          {what.map((x) => (
            <Label key={x}>{x}</Label>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Eye size={13} strokeWidth={1.75} color={c.soft} />
          <Mono size={12} color={c.soft}>
            {m.spectators}
          </Mono>
        </View>
      </View>
      {seats.map((s) => (
        <View key={s.seat} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <ArenaAvatar player={s.player} bot={s.bot} size={28} />
          <View style={{ flex: 1 }}>
            <NameLine player={s.player} bot={s.bot} small />
          </View>
          <Serif size={20}>{s.points}</Serif>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
        {/* The web's dot pings; here it is still (nothing animates without end). */}
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.red }} />
        <AText soft size={12}>
          {where}
        </AText>
      </View>
    </Pressable>
  );
}
