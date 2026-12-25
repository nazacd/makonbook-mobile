// One import per weight: the package's index pulls in all sixteen font files.
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_500Medium_Italic } from '@expo-google-fonts/nunito/500Medium_Italic';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_700Bold_Italic } from '@expo-google-fonts/nunito/700Bold_Italic';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { Asset } from 'expo-asset';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LaunchScreen, LAUNCH_LOGO } from '@/components/LaunchScreen';
import { PushGate } from '@/components/push/PushGate';
import { PdfGate } from '@/components/sets/PdfGate';
import { TextConfigEpoch } from '@/components/Text';
import { UpdateRequired } from '@/components/UpdateRequired';
import { placementImages } from '@/data/assetMap';
import { useColors, useScheme } from '@/design/colors';
import { useFormSheetOptions, useHeaderOptions } from '@/design/navigation';
import { AppearanceProvider, useAppearance } from '@/lib/appearance';
import { connectFocusManager, createQueryClient, useUpdateRequired } from '@/lib/api/queries';
import { AuthProvider, useAuth } from '@/lib/auth/session';
import { ParentProvider, useParent } from '@/lib/parent/session';
import { StartProvider, useStart } from '@/lib/start/store';
import '../global.css';

SplashScreen.preventAutoHideAsync();

// Long enough that the spinner reads as "loading" rather than a one-frame
// flicker on fast devices, short enough not to slow down a cold start.
const MIN_LAUNCH_MS = 800;

const PRELOAD_ASSETS = [LAUNCH_LOGO, ...Object.values(placementImages)];

const queryClient = createQueryClient();

export default function RootLayout() {
  const [assetsReady, setAssetsReady] = useState(false);

  useEffect(() => {
    const minDelay = new Promise((resolve) => setTimeout(resolve, MIN_LAUNCH_MS));
    // A failed preload only means an image loads lazily later — never block
    // the app on it.
    const preload = Asset.loadAsync(PRELOAD_ASSETS).catch(() => {});
    Promise.all([minDelay, preload]).then(() => setAssetsReady(true));
  }, []);

  useEffect(connectFocusManager, []);

  // Nunito, the app's typeface, and the achievements' pixel face. A font that fails to load falls back to the
  // system font; never block the app on it. While they are still loading, though, no screen is drawn (the launch
  // screen covers the moment): text laid out before its font exists is measured and drawn in the system font and
  // is not measured again when the font arrives. Signed out, nothing else was slow enough to hide that: the
  // first run's slides came up in the system font, and labels elsewhere kept a width that cut them ("Wor…").
  const [fontsLoaded, fontError] = useFonts({
    Nunito_500Medium,
    Nunito_500Medium_Italic,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_700Bold_Italic,
    Nunito_800ExtraBold,
    'Mojang-Regular': require('../../assets/fonts/Mojang-Regular.ttf'),
    'Mojang-Bold': require('../../assets/fonts/Mojang-Bold.ttf'),
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ParentProvider>
            <StartProvider>
              <AppearanceProvider>
                <TextConfigEpoch>
                  <Themed>
                    <RootNavigator fontsReady={fontsLoaded || !!fontError} />
                    <PushReady fontsReady={fontsLoaded || !!fontError} />
                    <Launch assetsReady={assetsReady && (fontsLoaded || !!fontError)} />
                  </Themed>
                </TextConfigEpoch>
              </AppearanceProvider>
            </StartProvider>
          </ParentProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

// Push notifications' gate, told when the navigator draws routes (the same
// condition as RootNavigator's): a tapped notification opens its screen only
// then. Beside the navigator, so nothing it holds re-renders a screen.
function PushReady({ fontsReady }: { fontsReady: boolean }) {
  const { status } = useAuth();
  const parent = useParent();
  const start = useStart();
  const ready = status !== 'loading' && parent.ready && start.ready && fontsReady;
  return (
    <>
      <PushGate ready={ready} />
      {/* A teacher's PDFs on their way, and one another app hands over: the same rule. */}
      <PdfGate ready={ready} />
    </>
  );
}

// Navigation colours, the status bar and the window behind every screen follow
// the colour scheme (the phone's, or the Appearance choice in Profile).
function Themed({ children }: { children: ReactNode }) {
  const colors = useColors();
  const scheme = useScheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, background: colors.bg, card: colors.bg, text: colors.ink, border: colors.line, primary: colors.accent },
  };

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  return (
    <ThemeProvider value={theme}>
      {children}
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

// The native splash can only show a static image, so it is swapped for an
// identical JS copy (plus a spinner) as soon as that copy has painted, which
// stays over the app until assets are loaded and we know whether someone is
// signed in — so the first screen people see is the right one.
function Launch({ assetsReady }: { assetsReady: boolean }) {
  const { status } = useAuth();
  const parent = useParent();
  const appearance = useAppearance();
  const start = useStart();
  if (assetsReady && status !== 'loading' && parent.ready && appearance.ready && start.ready) return null;
  return <LaunchScreen onLayout={() => SplashScreen.hide()} />;
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const colors = useColors();
  const headerOptions = useHeaderOptions();
  const sheetOptions = useFormSheetOptions();
  const { status } = useAuth();
  const parent = useParent();
  const updateRequired = useUpdateRequired();
  const signedIn = status === 'signedIn';
  // A parent's phone: children added with their codes, nobody signed in.
  const parentMode = !signedIn && parent.kids.length > 0;
  // A new phone: nobody has signed in here and the first run hasn't been finished or put off.
  const start = useStart();
  const firstRun = !signedIn && !parentMode && !start.state.seen;

  if (updateRequired) return <UpdateRequired />;
  // Until we know whether someone is signed in, render no routes at all (the
  // launch screen covers this moment). Otherwise the guards would treat the
  // person as signed out and redirect away from the URL the app was opened
  // with — losing, for example, a check-in link scanned with the camera.
  // The same while the fonts load: see useFonts above.
  if (status === 'loading' || !parent.ready || !start.ready || !fontsReady) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      {/* "/" is Home inside (app). Signed out, that is guarded and the router
          falls back to the first screen available: on a new phone the first
          run (slides, the questions, a quick check, then the account); after
          it Welcome; or a parent's home on a parent's phone. */}
      <Stack.Protected guard={firstRun}>
        <Stack.Screen name="start/index" />
        <Stack.Screen name="start/questions" />
        {/* Its clock runs: no swiping back out of a question by accident. */}
        <Stack.Screen name="start/level" />
        <Stack.Screen name="start/account" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn && !parentMode}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="parent-code" options={headerOptions} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>

      <Stack.Protected guard={parentMode}>
        <Stack.Screen name="parent" />
      </Stack.Protected>

      {/* A student can sign in on a parent's phone too (a shared phone). It
          comes after the parent's screens: a guard falls back to the first
          screen available, and on a parent's phone that is their home. */}
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ ...headerOptions, title: 'Sign in' }} />
        <Stack.Screen name="email" options={{ ...headerOptions, title: 'Email code' }} />
        <Stack.Screen name="reset" options={{ ...headerOptions, title: 'New password' }} />
        {/* Where Google and Telegram come back with a ticket (makonbookmobile://auth/…). */}
        <Stack.Screen name="auth/google" />
        <Stack.Screen name="auth/telegram" />
      </Stack.Protected>

      {/* The Level Check is public: no account, nothing leaves the device. */}
      <Stack.Screen name="level-check" options={{ ...headerOptions, title: 'Level Check' }} />
      <Stack.Screen name="placement/[subject]" />

      {/* The design kit, for reviewing the interface's pieces. Development builds only. */}
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="kit" options={{ ...headerOptions, title: 'Design kit' }} />
        <Stack.Screen name="kit-sheet" options={sheetOptions} />
      </Stack.Protected>
    </Stack>
  );
}
