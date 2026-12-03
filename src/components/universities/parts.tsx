import { View } from 'react-native';

import { Medallion } from '@/components/roadmap/Medallion';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import type { Fit } from '@/lib/api/universitySection';

/** A university's badge: its logo in a ring, or its letters; the dream university's ring is gold. */
export function UniBadge({ id, name, logo, size, dream = false }: { id: string; name: string; logo: string | null; size: number; dream?: boolean }) {
  // A steady colour for the ones without a logo, from the id.
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
  return <Medallion name={name} size={size} state={dream ? 'done' : 'open'} country={n} logo={logo} />;
}

/** The admitted middle 50 % on the SAT's scale, with the student's target on it. */
export function ScoreBar({ range, target }: { range: { p25: number; p75: number }; target: number | null }) {
  const colors = useColors();
  // The scale starts a little below whichever is lower, so a narrow range still reads.
  const lo = Math.max(400, Math.floor((Math.min(range.p25, target ?? 1600) - 150) / 100) * 100);
  const at = (n: number) => ((Math.min(1600, Math.max(lo, n)) - lo) / (1600 - lo)) * 100;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Admitted middle 50%: ${range.p25} to ${range.p75}${target ? `; your target ${target}` : ''}`} style={{ marginTop: 26 }}>
      <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.track }}>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: `${at(range.p25)}%`, width: `${at(range.p75) - at(range.p25)}%`, borderRadius: 6, backgroundColor: colors.primary, opacity: 0.75 }} />
        {target != null && (
          <View style={{ position: 'absolute', top: -6, left: `${at(target)}%`, marginLeft: -2, width: 4, height: 24, borderRadius: 2, backgroundColor: colors.gold }}>
            <View style={{ position: 'absolute', top: -20, left: -40, width: 84, alignItems: 'center' }}>
              <Text variant="caption" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                You {target}
              </Text>
            </View>
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
          {lo}
        </Text>
        <Text variant="caption" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
          admitted {range.p25}–{range.p75}
        </Text>
        <Text variant="caption" weight="medium" style={{ color: colors.ink3, fontVariant: ['tabular-nums'] }}>
          1600
        </Text>
      </View>
    </View>
  );
}

/** A small fact on a card: quieter than a Chip, several to a line. */
export function Tag({ children, fg, bg }: { children: string; fg?: string; bg?: string }) {
  const colors = useColors();
  return (
    <View style={{ borderRadius: 999, backgroundColor: bg ?? colors.surface2, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Text variant="caption" style={{ color: fg ?? colors.ink2, fontVariant: ['tabular-nums'] }}>
        {children}
      </Text>
    </View>
  );
}

export function FitTag({ fit }: { fit: Fit }) {
  const colors = useColors();
  const tone = { good: [colors.good, colors.goodTint], watch: [colors.watch, colors.watchTint], bad: [colors.bad, colors.badTint] }[fit.tone] as [string, string];
  return (
    <Tag fg={tone[0]} bg={tone[1]}>
      {fit.label}
    </Tag>
  );
}
