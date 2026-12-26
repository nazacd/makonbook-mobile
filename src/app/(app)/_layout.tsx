import { router, Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

import { AchievementToasts } from '@/components/achievements/Toasts';
import { Button } from '@/components/Button';
import { ModalSafeArea } from '@/components/ModalSafeArea';
import { Notice } from '@/components/Notice';
import { StartHandOff } from '@/components/start/HandOff';
import { useColors } from '@/design/colors';
import { useFormSheetOptions, useHeaderOptions, useSheetOptions } from '@/design/navigation';
import { canDeleteAccount, needsPhone } from '@/lib/api/accounts';
import { useRetryOnReconnect } from '@/lib/api/connection';
import { describeError } from '@/lib/api/errors';
import { hasArena, useMe, useRefreshOnNavigation } from '@/lib/api/queries';
import { useAuth } from '@/lib/auth/session';

// A full-screen modal route gets a safe-area provider of its own (on iOS, where it needs one: ModalSafeArea).
function modalSafeArea({ children, options }: { children: ReactNode; options: { presentation?: string } }) {
  return options.presentation === 'fullScreenModal' ? <ModalSafeArea>{children}</ModalSafeArea> : <>{children}</>;
}

export default function SignedInLayout() {
  const colors = useColors();
  const headerOptions = useHeaderOptions();
  const closeSheet = Platform.OS === 'ios' ? () => <Button label="Cancel" variant="plain" onPress={() => router.back()} /> : undefined;
  const sheetOptions = { ...useSheetOptions(), headerRight: closeSheet };
  const tallSheet = useFormSheetOptions([0.6, 1]);
  const goalsSheet = useFormSheetOptions([0.75, 1]);
  const me = useMe();
  const { signOut } = useAuth();
  useRefreshOnNavigation();
  useRetryOnReconnect();

  // A cold start with a saved session: wait for the profile before showing
  // anything that depends on it. Once loaded it is kept, so a failed refetch
  // later (offline) doesn't take the screen away.
  if (!me.data) {
    return (
      <View className="flex-1 items-center justify-center gap-6 bg-brand px-6">
        {me.isError ? (
          <>
            <Notice tone="error" title="Couldn't load your classes" message={describeError(me.error)} />
            <View className="w-full gap-2">
              <Button label="Try again" onPress={() => me.refetch()} loading={me.isFetching} />
              <Button label="Take the Level Check" variant="plain" onPress={() => router.push('/level-check')} />
              <Button label="Sign out" variant="destructive" onPress={signOut} />
            </View>
          </>
        ) : (
          <ActivityIndicator color={colors.accent} accessibilityLabel="Loading" />
        )}
      </View>
    );
  }

  // Still on the default password (last 4 digits of the phone): the only
  // screen is choose-password. Once it is changed that screen is guarded, and
  // the router falls back to the first available screen, Classes.
  const mustChange = me.data.must_change_password;
  // An account made without a phone number: nothing opens until it is proven,
  // so its only screen is the one that proves it.
  const mustProvePhone = !mustChange && needsPhone(me.data);

  return (
    <View style={{ flex: 1 }}>
      <Stack screenLayout={modalSafeArea} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Protected guard={!mustChange && !mustProvePhone}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="password" options={{ ...sheetOptions, title: 'Change password' }} />
          <Stack.Screen name="username" options={{ ...sheetOptions, title: 'Username' }} />
          <Stack.Screen name="edit-profile" options={{ ...sheetOptions, title: 'Edit profile' }} />
          <Stack.Screen name="classes" options={{ ...headerOptions, title: 'Classes' }} />
          <Stack.Screen name="progress" options={{ ...headerOptions, title: 'Your progress' }} />
          <Stack.Screen name="room" options={{ ...headerOptions, title: 'Mako’s room' }} />
          <Stack.Screen name="assigned/[kind]" options={{ ...headerOptions, title: 'Homework' }} />
          <Stack.Screen name="rating" options={{ ...headerOptions, title: 'Rating' }} />
          <Stack.Screen name="support/index" options={{ ...headerOptions, title: 'Support lessons' }} />
          <Stack.Screen name="support-bookings/index" options={{ ...headerOptions, title: 'Booked support' }} />
          <Stack.Screen name="support-bookings/new" options={{ ...headerOptions, title: 'Book support' }} />
          <Stack.Screen name="support-bookings/[id]" options={{ ...headerOptions, title: 'Support lesson' }} />
          <Stack.Screen name="term-exams/index" options={{ ...headerOptions, title: 'Mid-term & final' }} />
          <Stack.Screen name="term-exams/[seat]" options={{ ...headerOptions, title: 'Exam' }} />
          {/* The journey is its own night, edge to edge; its stops and lessons are ordinary pages. */}
          <Stack.Screen name="roadmap/[id]/index" />
          <Stack.Screen name="roadmap/[id]/unit/[unitId]" options={{ ...headerOptions, title: 'Roadmap' }} />
          <Stack.Screen name="roadmap/[id]/lesson/[lessonId]" options={{ ...headerOptions, title: 'Lesson' }} />
          {/* The Foundation course: its map is the same night; its stops and lessons are ordinary pages; a practice fills the screen. */}
          <Stack.Screen name="foundation/index" />
          <Stack.Screen name="foundation/stops/[unitId]" options={{ ...headerOptions, title: 'Foundation Math' }} />
          <Stack.Screen name="foundation/lessons/[lessonId]/index" options={{ ...headerOptions, title: 'Lesson' }} />
          <Stack.Screen name="foundation/lessons/[lessonId]/[part]" options={{ ...headerOptions, title: 'Lesson' }} />
          <Stack.Screen name="foundation/lessons/[lessonId]/homework" options={{ ...headerOptions, title: 'Revise your mistakes' }} />
          <Stack.Screen name="foundation/extra-stops/[stopId]" options={{ ...headerOptions, title: 'Extra stop' }} />
          <Stack.Screen name="foundation/attempts/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="bank/index" options={{ ...headerOptions, title: 'Question bank' }} />
          <Stack.Screen name="bank/[subject]" options={{ ...headerOptions, title: 'Question bank' }} />
          <Stack.Screen name="bank/saved" options={{ ...headerOptions, title: 'Saved questions' }} />
          <Stack.Screen name="bank/history" options={{ ...headerOptions, title: 'Practice history' }} />
          <Stack.Screen name="training/index" options={{ ...headerOptions, title: 'Training Hall' }} />
          <Stack.Screen name="training/drill" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="problems" options={{ ...headerOptions, title: 'Problem questions' }} />
          {/* Teachers: an assignment's results, a new one (its own full screen), a group's hub. */}
          <Stack.Screen name="assign/[id]" options={{ ...headerOptions, title: 'Assignment' }} />
          <Stack.Screen name="assign/new" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          {/* Teachers' own homework: what can be given now, a PDF on its way, the saved sets; checking a set fills the screen. */}
          <Stack.Screen name="homework/give" options={{ ...headerOptions, title: 'Give homework' }} />
          <Stack.Screen name="homework/import" options={{ ...headerOptions, title: 'Import a PDF' }} />
          <Stack.Screen name="homework/sets" options={{ ...headerOptions, title: 'Saved sets' }} />
          <Stack.Screen name="homework/set/[id]" options={{ ...headerOptions, title: 'Saved set' }} />
          <Stack.Screen name="homework/check/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="group/[id]" options={{ ...headerOptions, title: 'Group' }} />
          <Stack.Screen name="group-homework/[id]" options={{ ...headerOptions, title: 'Homework' }} />
          {/* A group's weekly rating: a card a student, full screen (the cards go sideways). */}
          <Stack.Screen name="rate-week/[group]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          {/* Support teachers: today's homework checks; one fills the screen (its cards go sideways). */}
          <Stack.Screen name="homework-checks/index" options={{ ...headerOptions, title: 'Homework checks' }} />
          <Stack.Screen name="homework-checks/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          {/* The Arena: its own frame, look and stack (arena/_layout). Not there for whom it isn't open: a link to it lands on Today. */}
          <Stack.Protected guard={hasArena(me.data)}>
            <Stack.Screen name="arena" />
          </Stack.Protected>
          <Stack.Screen name="competitions/index" options={{ ...headerOptions, title: 'Competitions' }} />
          <Stack.Screen name="competitions/[id]" options={{ ...headerOptions, title: 'Competition' }} />
          <Stack.Screen name="universities/index" options={{ ...headerOptions, title: 'Universities' }} />
          <Stack.Screen name="universities/[id]" options={{ ...headerOptions, title: 'University' }} />
          <Stack.Screen name="library/index" options={{ ...headerOptions, title: 'Library' }} />
          <Stack.Screen name="library/[id]" options={{ ...headerOptions, title: 'Book' }} />
          {/* The reader fills the screen. */}
          <Stack.Screen name="library/read/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          {/* A set fills the screen; leaving saves it, and it continues where it stopped. */}
          <Stack.Screen name="assessment/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="notifications" options={tallSheet} />
          <Stack.Screen name="support/ask" options={goalsSheet} />
          <Stack.Screen name="notification-settings" options={{ ...headerOptions, title: 'Notifications' }} />
          {/* Every section, from the Home button. */}
          <Stack.Screen name="sections" options={goalsSheet} />
          <Stack.Screen name="goals" options={goalsSheet} />
          {/* What Home shows, and in what order. */}
          <Stack.Screen name="home-layout" options={tallSheet} />
          <Stack.Screen name="attendance/[id]" options={{ ...headerOptions, title: 'Attendance' }} />
          <Stack.Screen name="my-attendance/[groupId]" options={{ ...headerOptions, title: 'Attendance' }} />
          <Stack.Screen name="my-homework/[groupId]" options={{ ...headerOptions, title: 'Homework checks' }} />
          <Stack.Screen name="practice/test/[code]" options={{ ...headerOptions, title: 'Practice test' }} />
          <Stack.Screen name="practice/result/[id]" options={{ ...headerOptions, title: 'Result' }} />
          <Stack.Screen name="practice/review/[id]/[slot]" options={{ ...headerOptions, title: 'Question' }} />
          <Stack.Screen name="practice/group/[id]" options={{ ...headerOptions, title: 'Practice' }} />
          <Stack.Screen name="practice/new" options={{ ...headerOptions, title: 'New results' }} />
          <Stack.Screen name="practice/history/[code]" options={{ ...headerOptions, title: 'History' }} />
          <Stack.Screen name="vocab/group/[id]" options={{ ...headerOptions, title: 'Words' }} />
          <Stack.Screen name="vocab/list/[slug]" options={{ ...headerOptions, title: 'Words' }} />
          <Stack.Screen name="vocab/study" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          {/* The word games fill the screen, like a study session. */}
          <Stack.Screen name="vocab/play/pairs" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="vocab/play/unscramble" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="vocab/play/gap" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="vocab/leaderboard" options={{ ...headerOptions, title: 'Leaderboard' }} />
          <Stack.Screen name="vocab/decks/index" options={{ ...headerOptions, title: 'Decks' }} />
          <Stack.Screen name="vocab/decks/new" options={{ ...headerOptions, title: 'New deck' }} />
          <Stack.Screen name="vocab/decks/[id]/index" options={{ ...headerOptions, title: 'Deck' }} />
          <Stack.Screen name="vocab/decks/[id]/edit" options={{ ...headerOptions, title: 'Edit deck' }} />
          {/* A test fills the screen; leaving goes through its Home button, which saves and pauses it. */}
          <Stack.Screen name="practice/run/[code]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          {/* The scanner rises from the Scan button at the bottom and goes back down. */}
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="att/[sessionId]/[window]/[sig]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        </Stack.Protected>
        <Stack.Protected guard={mustProvePhone}>
          <Stack.Screen
            name="phone"
            options={{
              ...headerOptions,
              title: 'Your phone number',
              headerBackVisible: false,
              gestureEnabled: false,
              // Never a dead end: someone on the wrong account can leave.
              headerRight: () => <Button label="Sign out" variant="plain" onPress={signOut} />,
            }}
          />
        </Stack.Protected>
        {/* Leaving for good: an account made here, from Profile or from the phone
            step. After the screens above, so it is never where the router lands
            by itself. */}
        <Stack.Protected guard={!mustChange && canDeleteAccount(me.data)}>
          <Stack.Screen name="delete-account" options={{ ...sheetOptions, title: 'Delete account' }} />
        </Stack.Protected>
        <Stack.Protected guard={mustChange}>
          <Stack.Screen
            name="choose-password"
            options={{
              ...headerOptions,
              title: 'Choose a password',
              headerBackVisible: false,
              gestureEnabled: false,
              // Never a dead end: someone on the wrong account can leave.
              headerRight: () => <Button label="Sign out" variant="plain" onPress={signOut} />,
            }}
          />
        </Stack.Protected>
      </Stack>
      {/* Over every signed-in screen: what was just earned. */}
      <AchievementToasts />
      {/* A new account made at the end of the first run: its answers, then its roadmap. */}
      <StartHandOff />
    </View>
  );
}
