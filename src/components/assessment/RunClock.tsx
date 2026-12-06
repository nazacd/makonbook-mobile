import { Pause, Play, Timer } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useFastNow } from '@/lib/clock';

// The clock in the middle of a set's top bar. A timed set counts down to its
// deadline and hands itself in at zero; an untimed one counts the time spent
// and can be paused. Pressing the time hides it (and shows it again), except
// in a countdown's last minute.

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** How a countdown is said aloud: "1 minute 52 seconds left". */
export function timeLeftLabel(seconds: number): string {
  return `${count(Math.floor(seconds / 60), 'minute')} ${count(seconds % 60, 'second')} left`;
}

function digits(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

export function RunClock({ deadline, onEnd, spent, paused, onPause }: { deadline: number | null; onEnd: () => void; /** Seconds already spent on the set. */ spent: number; paused: boolean; onPause: (on: boolean) => void }) {
  const colors = useColors();
  const [hidden, setHidden] = useState(false);
  if (deadline != null) return <Countdown deadline={deadline} onEnd={onEnd} hidden={hidden} onToggle={() => setHidden((h) => !h)} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Stopwatch spent={spent} running={!paused} hidden={hidden} onToggle={() => setHidden((h) => !h)} />
      <Pressable
        onPress={() => onPause(!paused)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Resume' : 'Pause'}
        style={({ pressed }) => ({ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: paused ? colors.accent : colors.lineStrong, backgroundColor: paused ? colors.accentTint : pressed ? colors.paper2 : 'transparent' })}>
        <Icon as={paused ? Play : Pause} size={12} color={paused ? colors.accent : colors.ink2} fill={paused ? colors.accent : colors.ink2} />
      </Pressable>
    </View>
  );
}

function Face({ text, label, color, hidden, onToggle }: { text: string; label: string; color: string; hidden: boolean; onToggle: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onToggle} hitSlop={8} accessibilityRole="timer" accessibilityLabel={hidden ? 'Time hidden' : label} accessibilityHint={hidden ? 'Shows the time' : 'Hides the time'} style={{ minWidth: 64, height: 36, alignItems: 'center', justifyContent: 'center' }}>
      {hidden ? <Icon as={Timer} size={20} color={colors.ink2} /> : <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 21, lineHeight: 28, color, fontVariant: ['tabular-nums'] }}>{text}</Text>}
    </Pressable>
  );
}

function Countdown({ deadline, onEnd, hidden, onToggle }: { deadline: number; onEnd: () => void; hidden: boolean; onToggle: () => void }) {
  const colors = useColors();
  const now = useFastNow();
  const left = Math.max(0, deadline - now);
  const ended = useRef(false);
  const latest = useRef(onEnd);
  useEffect(() => {
    latest.current = onEnd;
  });
  useEffect(() => {
    if (left === 0 && !ended.current) {
      ended.current = true;
      latest.current();
    }
  }, [left]);
  const s = Math.ceil(left / 1000);
  const low = s <= 60;
  return <Face text={digits(s)} label={timeLeftLabel(s)} color={low ? colors.bad : colors.ink} hidden={hidden && !low} onToggle={onToggle} />;
}

/** Time spent, counted while it runs and the app is in front. */
function Stopwatch({ spent, running, hidden, onToggle }: { spent: number; running: boolean; hidden: boolean; onToggle: () => void }) {
  const colors = useColors();
  const [ms, setMs] = useState(spent * 1000);
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      if (AppState.currentState === 'active') setMs((m) => m + (now - last));
      last = now;
    }, 500);
    return () => clearInterval(id);
  }, [running]);
  const s = Math.floor(ms / 1000);
  return <Face text={digits(s)} label={`${Math.floor(s / 60)} minutes ${s % 60} seconds spent${running ? '' : ', paused'}`} color={running ? colors.ink : colors.ink3} hidden={hidden} onToggle={onToggle} />;
}
