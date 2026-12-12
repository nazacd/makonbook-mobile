import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { metaOf, toCups } from '@/components/arena/cups/format';
import { OfficialBadge } from '@/components/arena/cups/parts';
import { Bracket, Groups, Players, Podium } from '@/components/arena/cups/Stage';
import { ReportCup, StatusPanel } from '@/components/arena/cups/Status';
import { ART, ArBtn, ArenaPage, ArtBanner, AText, Muted, NameLine, Seg, Serif } from '@/components/arena/parts';
import { useArena } from '@/components/arena/theme';
import { CUP_STATUS_LABEL, useArenaMe, useCup } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';

// A cup's page (the API's spec 32.12; the web's CupPage in
// screens/arena/Cups): what it is, where it stands and what the reader can do
// (join, leave, start, call off, go to their match), the podium at the end,
// then the bracket, the groups' tables and the players. The server runs the
// cup; the page reads it every four seconds while it is played (useCup), and
// a player's own match comes over the stream: the Arena's layout goes to it.

type Show = 'bracket' | 'groups' | 'players';
const WHITE = 'rgba(255,255,255,0.75)';

export default function ArenaCup() {
  const { c } = useArena();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const cup = useCup(id);
  const me = useArenaMe().data?.player.id;
  const [show, setShow] = useState<Show | null>(null);
  const [pulling, setPulling] = useState(false);
  const pull = () => {
    setPulling(true);
    cup
      .refetch()
      .catch(() => {})
      .then(() => setPulling(false));
  };

  if (cup.isPending)
    return (
      <ArenaPage title="Cup">
        <Muted>Loading…</Muted>
      </ArenaPage>
    );
  if (cup.isError && !cup.data)
    return (
      <ArenaPage title="Cup" refreshing={pulling} onRefresh={pull}>
        <View style={{ paddingVertical: 36, alignItems: 'center' }}>
          <View accessibilityRole="alert">
            <AText color={c.red} center>
              {cup.error instanceof ApiError && cup.error.code === 'no_cup' ? 'There is no such cup.' : describeError(cup.error)}
            </AText>
          </View>
          <ArBtn label="All cups" onPress={toCups} style={{ marginTop: 16 }} />
        </View>
      </ArenaPage>
    );

  const data = cup.data;
  const hasGroups = data.groups.length > 0;
  const started = data.status !== 'registration' && data.status !== 'cancelled';
  const fallback: Show = !started ? 'players' : data.status === 'groups' ? 'groups' : 'bracket';
  // A choice the cup no longer offers (it was made before the start, say) gives way to the usual one.
  const shown: Show = show === 'players' || (show === 'bracket' && started) || (show === 'groups' && hasGroups) ? show : fallback;
  return (
    <ArenaPage title="Cup" refreshing={pulling} onRefresh={pull}>
      <ArtBanner art={ART.cups}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {data.official ? (
            <OfficialBadge />
          ) : (
            <AText size={11} weight="semiBold" color={WHITE} style={{ letterSpacing: 1.2 }}>
              CUP
            </AText>
          )}
          <AText size={11} weight="semiBold" color={WHITE} style={{ letterSpacing: 1.2 }}>
            {CUP_STATUS_LABEL[data.status].toUpperCase()}
          </AText>
        </View>
        <View accessibilityRole="header" style={{ marginTop: 4 }}>
          <Serif size={30} color="#ffffff">
            {data.name}
          </Serif>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2, marginTop: 4 }}>
          <AText color={WHITE}>{metaOf(data)}</AText>
          <AText color={WHITE}>up to {data.size} players</AText>
          {data.creator && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
              <AText color={WHITE}>made by</AText>
              <NameLine player={data.creator} small color="#ffffff" />
            </View>
          )}
        </View>
      </ArtBanner>

      <StatusPanel cup={data} me={me} />

      {data.status === 'finished' && <Podium cup={data} />}

      {data.status !== 'cancelled' && (
        <>
          <Seg
            small
            style={{ marginTop: 28 }}
            label="Show"
            value={shown}
            onChange={setShow}
            options={[...(started ? [{ value: 'bracket' as Show, label: 'Bracket' }] : []), ...(hasGroups ? [{ value: 'groups' as Show, label: 'Groups' }] : []), { value: 'players' as Show, label: `Players (${data.players})` }]}
          />
          <View style={{ marginTop: 16 }}>
            {shown === 'bracket' && <Bracket cup={data} me={me} />}
            {shown === 'groups' && <Groups cup={data} me={me} />}
            {shown === 'players' && <Players cup={data} />}
          </View>
        </>
      )}
      <ReportCup id={data.id} mine={data.mine} />
    </ArenaPage>
  );
}
