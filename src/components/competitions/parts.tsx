import { CalendarClock } from 'lucide-react-native';
import { View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { clock, SUBJECT_LABEL, untilWords, type Competition } from '@/lib/api/competitions';
import { dueLong } from '@/lib/assignments/format';
import { useFastNow } from '@/lib/clock';

const SUBJECT_TONE = { math: 'math', english: 'english', mixed: 'primary' } as const;

/** A competition's subject, where it stands, and the student's part in it, as chips. */
export function StatusChips({ c, status, detail = false }: { c: Competition; status: Competition['status']; /** On its own page: "Coming up" and "Ended" are said too. */ detail?: boolean }) {
  const mine = c.mine;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <Chip label={SUBJECT_LABEL[c.subject]} tone={SUBJECT_TONE[c.subject]} />
      {status === 'live' && <Chip label="Live" tone="bad" />}
      {detail && status === 'upcoming' && <Chip label="Coming up" tone="info" />}
      {detail && status === 'ended' && <Chip label="Ended" />}
      {mine?.finished && <Chip label="Handed in" tone="good" />}
      {mine && !mine.finished && status === 'live' && <Chip label="In progress" tone="watch" />}
    </View>
  );
}

/** "Starts in 2 days · 12 Dec, 18:00" far off; a ticking clock in the last hour. */
export function StartsIn({ at, skew }: { at: number; skew: number }) {
  const colors = useColors();
  const now = useFastNow() + skew;
  const left = at - now;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      <Icon as={CalendarClock} size={14} color={colors.ink2} />
      <Text variant="footnote" style={{ color: colors.ink2, flexShrink: 1, fontVariant: ['tabular-nums'] }}>
        {left <= 0 ? 'Starting…' : left < 3_600_000 ? `Starts in ${clock(left)}` : `Starts in ${untilWords(left)} · ${dueLong(new Date(at).toISOString())}`}
      </Text>
    </View>
  );
}

/** The time left on an open attempt, on the server's clock. */
export function TimeLeft({ deadline, skew }: { deadline: number; skew: number }) {
  const colors = useColors();
  const now = useFastNow() + skew;
  return (
    <Text variant="callout" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
      {clock(deadline - now)}
    </Text>
  );
}
