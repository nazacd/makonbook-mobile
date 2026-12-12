import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArBtn, ArenaAvatar, ArenaPage, ArLine, ART, ArtBanner, AText, Mono, Muted, SubjectIcon } from '@/components/arena/parts';
import { MatchSetup } from '@/components/arena/Setup';
import { useArena } from '@/components/arena/theme';
import { useArenaMe, useBots, usePlayBot, type ArenaBot } from '@/lib/api/arena';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';

// Play a bot (the API's spec 32.4; the web's screens/arena/Bots): any of
// thirty, any format, always casual.

export default function ArenaBots() {
  const { c } = useArena();
  const insets = useSafeAreaInsets();
  const bots = useBots();
  const [chosen, setChosen] = useState<ArenaBot | null>(null);
  return (
    <ArenaPage title="Play a bot" scroll={false}>
      <FlatList
        data={bots.data ?? []}
        keyExtractor={(b) => b.code}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: insets.bottom + 28 }}
        ListHeaderComponent={
          <View>
            <ArtBanner art={ART.bots} title="Play a bot" sub="Thirty opponents from easy to fierce. They start at once and never move your rating." />
            <View style={{ height: 24 }} />
            {!!bots.data?.length && <ArLine />}
          </View>
        }
        ListEmptyComponent={bots.isPending ? <Muted>Loading…</Muted> : bots.isError ? <AText color={c.red}>{describeError(bots.error)}</AText> : null}
        ItemSeparatorComponent={ArLine}
        ListFooterComponent={bots.data?.length ? <ArLine /> : null}
        renderItem={({ item: b }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
            <ArenaAvatar bot={b} size={36} />
            <View style={{ flex: 1 }}>
              <AText size={15} weight="semiBold" numberOfLines={1}>
                {b.name}
              </AText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View accessible accessibilityLabel={`Math ${b.math}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <SubjectIcon subject="math" size={12} />
                  <Mono size={12} color={c.soft}>
                    {b.math}
                  </Mono>
                </View>
                <View accessible accessibilityLabel={`English ${b.english}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <SubjectIcon subject="english" size={12} />
                  <Mono size={12} color={c.soft}>
                    {b.english}
                  </Mono>
                </View>
              </View>
            </View>
            <ArBtn small label="Play" accessibilityLabel={`Play ${b.name}`} onPress={() => setChosen(b)} style={{ height: 44 }} />
          </View>
        )}
      />
      {chosen && <BotSetup bot={chosen} onClose={() => setChosen(null)} />}
    </ArenaPage>
  );
}

function BotSetup({ bot, onClose }: { bot: ArenaBot; onClose: () => void }) {
  const play = usePlayBot();
  const { refetch } = useArenaMe();
  // The sheet is closed first: it would stay over the duel otherwise.
  const toDuel = (id: string) => {
    onClose();
    router.push({ pathname: '/arena/duel/[id]', params: { id } });
  };
  return (
    <MatchSetup
      title={`Play ${bot.name.split(' ')[0]}`}
      action="Start match"
      busy={play.isPending}
      error={play.isError && !(play.error instanceof ApiError && play.error.code === 'in_match') ? describeError(play.error) : null}
      onClose={onClose}
      onStart={(input) =>
        play.mutate(
          { code: bot.code, input },
          {
            onSuccess: (m) => toDuel(m.id),
            onError: (e) => {
              if (e instanceof ApiError && e.code === 'in_match')
                void refetch().then((r) => {
                  if (r.data?.playing) toDuel(r.data.playing);
                });
            },
          },
        )
      }
    />
  );
}
