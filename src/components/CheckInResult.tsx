import { Check, Clock, Lock, RefreshCw, WifiOff, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Mako, type Emotion } from '@/components/mascot/Mako';
import { Text } from '@/components/Text';
import { useColors, type Palette } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { useCheckIn } from '@/lib/api/attendance';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import type { ScannedCode } from '@/lib/attendance/code';
import { parseClassName } from '@/lib/groups';
import { schoolClock } from '@/lib/schedule';
import { useSeason } from '@/lib/season';

type CheckInResultProps = {
  code: ScannedCode;
  onDone: () => void;
  /** Offered when scanning again could help. */
  onScanAgain?: () => void;
  /** The code changed while it was scanned: go back to the scanner instead of showing a screen. */
  onCodeChanged?: () => void;
};

type Badge = { fill: keyof Palette | null; icon: LucideIcon };
type Outcome = { badge: Badge; emotion: Emotion; title: string; message: string; retry?: boolean };

const GOOD: Badge = { fill: 'fillGood', icon: Check };
const LATE: Badge = { fill: 'fillWatch', icon: Clock };
const BAD: Badge = { fill: 'fillBad', icon: X };
// Neutral: nothing went wrong on the student's side.
const LOCKED: Badge = { fill: null, icon: Lock };

function outcomeOf(error: unknown): Outcome {
  const code = error instanceof ApiError ? error.code : 'unknown';
  switch (code) {
    case 'code_expired':
      return { badge: { fill: 'fillWatch', icon: RefreshCw }, emotion: 'surprised', title: 'The code just changed', message: 'Scan the one on your teacher’s screen now.', retry: true };
    case 'invalid_code':
      return { badge: BAD, emotion: 'thinking', title: 'Not a valid code', message: 'This isn’t a SATMAKON attendance code.', retry: true };
    case 'network':
      // Checking in is the server's to record: nothing to keep for later.
      return {
        badge: { fill: null, icon: WifiOff },
        emotion: 'sad',
        title: 'No internet',
        message: 'Checking in needs a connection. Turn on Wi-Fi or mobile data, then scan the code on your teacher’s screen again.',
        retry: true,
      };
    case 'session_closed':
      return { badge: LOCKED, emotion: 'sad', title: 'Attendance is closed', message: 'Your teacher has finished attendance for this lesson. Ask them to mark you.' };
    case 'not_in_roster':
      return { badge: BAD, emotion: 'worried', title: 'You’re not on this lesson’s list', message: 'If you should be, ask your teacher to mark you, and the office to check your group.' };
    case 'device_already_used':
      return { badge: BAD, emotion: 'worried', title: 'This phone was already used', message: 'It checked in another student for this lesson. Use your own phone, or ask your teacher to mark you.' };
    case 'marked_absent':
      return { badge: BAD, emotion: 'worried', title: 'Marked absent', message: 'Your teacher marked you absent for this lesson. Talk to them if that’s wrong.' };
    case 'forbidden':
      return { badge: BAD, emotion: 'thinking', title: 'Students only', message: 'Only students check in with a code.' };
    default:
      return { badge: BAD, emotion: 'sad', title: 'Couldn’t check you in', message: describeError(error), retry: true };
  }
}

/** Back to where they were this long after a check-in went through. */
const AUTO_RETURN_MS = 2000;

// Sends one scanned code and shows the answer: a clear yes (present or late),
// or what went wrong and what to do about it. A yes goes back by itself.
export function CheckInResult({ code, onDone, onScanAgain, onCodeChanged }: CheckInResultProps) {
  const colors = useColors();
  const checkIn = useCheckIn();
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return; // once per code, also under StrictMode's double effects
    sent.current = true;
    checkIn.mutate(code, {
      // The haptic fires with the answer appearing, not before or after.
      onSuccess: (r) => (r.already ? haptics.selection() : haptics.success()),
      onError: (e) => {
        // From the scanner, a code that just changed isn't worth a screen: the
        // scanner comes back with a hint.
        if (onCodeChanged && e instanceof ApiError && e.code === 'code_expired') {
          onCodeChanged();
          return;
        }
        haptics.error();
      },
    });
  }, [checkIn, code, onCodeChanged]);

  useEffect(() => {
    if (!checkIn.isSuccess) return;
    const timer = setTimeout(onDone, AUTO_RETURN_MS);
    return () => clearTimeout(timer);
  }, [checkIn.isSuccess, onDone]);

  let outcome: Outcome | null = null;
  if (checkIn.isSuccess) {
    const r = checkIn.data;
    const name = parseClassName(r.group_name);
    const when = schoolClock(Date.parse(r.at));
    outcome = r.already
      ? { badge: GOOD, emotion: 'happy', title: 'Already checked in', message: `${name.title}. You don’t need to scan again.` }
      : r.state === 'late'
        ? { badge: LATE, emotion: 'happy', title: 'Checked in late', message: `${name.title} · ${when}` }
        : { badge: GOOD, emotion: 'celebrate', title: 'You’re checked in', message: `${name.title} · ${when}` };
  } else if (checkIn.isError && !(onCodeChanged && checkIn.error instanceof ApiError && checkIn.error.code === 'code_expired')) {
    outcome = outcomeOf(checkIn.error);
  }

  return (
    <View className="flex-1 bg-brand">
      <SafeAreaView style={{ flex: 1 }}>
        <View className="flex-1 px-6 pb-4">
          <View className="flex-1 items-center justify-center gap-5">
            {outcome ? (
              <>
                <ResultMako badge={outcome.badge} emotion={outcome.emotion} />
                <View className="items-center gap-2">
                  <Text variant="title" style={{ color: colors.title, textAlign: 'center' }} accessibilityRole="header">
                    {outcome.title}
                  </Text>
                  <Text variant="body" style={{ color: colors.ink2, textAlign: 'center' }} accessibilityLiveRegion="polite">
                    {outcome.message}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <ActivityIndicator size="large" color={colors.accent} />
                <Text variant="body" style={{ color: colors.ink2 }}>
                  Checking you in…
                </Text>
              </>
            )}
          </View>
          {outcome && (
            <View className="w-full max-w-md gap-3 self-center">
              {outcome.retry && onScanAgain && <Button label="Scan again" onPress={onScanAgain} />}
              <Button label="Done" variant={outcome.retry && onScanAgain ? 'secondary' : 'primary'} onPress={onDone} />
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

// Mako takes the news: he cheers a check-in on time and worries with the
// student when it didn't work. The mark at his side says which it was, so the
// answer never rests on his face alone. He moves once, then rests.
function ResultMako({ badge, emotion }: { badge: Badge; emotion: Emotion }) {
  const colors = useColors();
  const { season } = useSeason();
  const fill = badge.fill ? colors[badge.fill] : null;
  return (
    <View style={{ width: 150, alignItems: 'center' }}>
      <Mako emotion={emotion} size={132} season={season} label="" />
      <View
        style={{
          position: 'absolute',
          right: 0,
          bottom: 4,
          width: 52,
          height: 52,
          borderRadius: 26,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: fill ?? colors.surface2,
          borderWidth: 4,
          borderColor: colors.bg,
        }}>
        <Icon as={badge.icon} size={24} color={fill ? colors.bg : colors.ink} strokeWidth={2.6} />
      </View>
    </View>
  );
}
