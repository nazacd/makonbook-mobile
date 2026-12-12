import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ArBtn, ART, AText, Label, Mono, pad2, Serif, SubjectIcon, toLobby, useElapsed } from '@/components/arena/parts';
import { useArena } from '@/components/arena/theme';
import { FORMAT_LABEL, SUBJECT_LABEL, useLeaveQueue, useQueueStatus } from '@/lib/api/arena';

// Waiting for an opponent (the API's spec 32.5; the web's
// screens/arena/Searching): the queue's state comes from the stream, and once
// the stream says a match was found the Arena's layout goes to it. This
// screen shows the state, lets the player cancel, and leaves when there is
// nothing to wait for. Leaving by the back gesture keeps the place in the
// queue, as on the web: Play then says so.

export default function ArenaSearching() {
  const { c, stream } = useArena();
  const insets = useSafeAreaInsets();
  const status = useQueueStatus();
  const leave = useLeaveQueue();
  const focused = useIsFocused();
  const st = status.data;
  const elapsed = useElapsed(st?.since);
  // This screen leaves once, whichever of its reasons comes first.
  const gone = useRef(false);

  // A match already found when the queue was read: the duel takes this
  // screen's place. A moment later, because a match the stream announces is
  // the layout's to open, and by then it has (this screen is gone with it).
  const found = st?.match_id ?? null;
  useEffect(() => {
    if (!found || !focused) return;
    const t = setTimeout(() => {
      if (gone.current) return;
      gone.current = true;
      router.replace({ pathname: '/arena/duel/[id]', params: { id: found } });
    }, 300);
    return () => clearTimeout(t);
  }, [found, focused]);

  // Not searching any more (cancelled, dropped by the server, or the queue could not be read): back to Play.
  const idle = !status.isPending && !st?.searching && !st?.match_id;
  useEffect(() => {
    if (!idle || !focused || gone.current) return;
    gone.current = true;
    toLobby();
  }, [idle, focused]);

  const cancel = () =>
    leave.mutate(undefined, {
      onSettled: () => {
        if (gone.current) return;
        gone.current = true;
        toLobby();
      },
    });

  if (!st || idle) return <View style={{ flex: 1, backgroundColor: c.canvas }} />;
  const input = st.input;
  const down = stream === 'down';
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {/* The lobby's pencils, faint, behind the search. */}
      <View aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '46%' }}>
        <Image source={ART.lobby} style={{ flex: 1, opacity: 0.4 }} contentFit="cover" />
        <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="sink" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.4" stopColor={c.canvas} stopOpacity={0} />
              <Stop offset="1" stopColor={c.canvas} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sink)" />
        </Svg>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={{ width: 80, height: 80, borderRadius: 40, borderWidth: 1, borderColor: c.brand, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>{input && <SubjectIcon subject={input.subject} size={28} color={c.brand} />}</View>
        <View accessibilityRole="header" accessibilityLiveRegion="polite" style={{ marginTop: 28 }}>
          <Serif size={30} style={{ textAlign: 'center' }}>
            {down ? 'Connection problem' : st.match_id ? 'Found one' : 'Finding an opponent'}
          </Serif>
        </View>
        {input && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 12, rowGap: 2, marginTop: 8 }}>
            <Label style={{ fontSize: 12 }}>
              {SUBJECT_LABEL[input.subject]} {FORMAT_LABEL[input.format]}
            </Label>
            <Label style={{ fontSize: 12 }}>{input.ranked ? 'Ranked' : 'Casual'}</Label>
            {input.best_of === 3 && <Label style={{ fontSize: 12 }}>Best of 3</Label>}
          </View>
        )}
        <View accessibilityRole="timer" style={{ marginTop: 20 }}>
          <Mono size={22}>{pad2(elapsed)}</Mono>
        </View>
        <AText soft size={12} center style={{ marginTop: 8 }}>
          {down ? 'Reconnecting… you keep your place for a little while.' : st.range === 0 ? 'Anyone now' : `Within ±${st.range} of your rating, widening as you wait`}
          {input?.bots && !down ? '. If nobody comes, a bot will.' : ''}
        </AText>
        <ArBtn label="Cancel" accessibilityLabel="Cancel the search" disabled={leave.isPending} onPress={cancel} style={{ width: 160, marginTop: 32 }} />
      </View>
    </View>
  );
}
