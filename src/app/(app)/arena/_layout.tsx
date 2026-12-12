import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';

import { ChallengeToasts, useArenaStream } from '@/components/arena/ArenaLive';
import { ArenaLookProvider, useArena } from '@/components/arena/theme';
import type { ArenaRoom } from '@/lib/api/arena';

// The Arena (the API's spec 32; the web's /arena): one entry in the app's
// stack with a stack of its own inside, in its own look. This layout owns
// what every Arena screen shares: the two typefaces (no screen is drawn
// before they are there: AGENTS gotcha 23), the theme, the live stream and
// the challenges that arrive over it. The five tabs (Play, Cups, Friends,
// Chat, Ranks) are drawn by each tab's screen (`ArenaPage tab=…`) and switch
// by replacing one another, so they change without an animation; everything
// else is pushed over them. The match screens (search, duel, result, watch)
// draw no bars at all.

const TAB = { animation: 'none' } as const;

export default function ArenaLayout() {
  const [challenges, setChallenges] = useState<ArenaRoom[]>([]);
  const stream = useArenaStream(setChallenges);
  const [fonts] = useFonts({ Newsreader_400Regular, Newsreader_500Medium, JetBrainsMono_500Medium, JetBrainsMono_700Bold });
  return (
    <ArenaLookProvider stream={stream}>
      <Frame ready={fonts}>
        <ChallengeToasts list={challenges} onDone={(id) => setChallenges((l) => l.filter((r) => r.id !== id))} />
      </Frame>
    </ArenaLookProvider>
  );
}

function Frame({ ready, children }: { ready: boolean; children: React.ReactNode }) {
  const { c, theme } = useArena();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {/* The Arena is dark unless set to light, whatever the app's appearance: the clock and battery follow it. */}
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {ready && (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas } }}>
          <Stack.Screen name="index" options={TAB} />
          <Stack.Screen name="cups/index" options={TAB} />
          <Stack.Screen name="friends" options={TAB} />
          <Stack.Screen name="chat/index" options={TAB} />
          <Stack.Screen name="ranks" options={TAB} />
        </Stack>
      )}
      {ready && children}
    </View>
  );
}
