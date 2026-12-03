import { router } from 'expo-router';
import { CircleCheck, List } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Tappable } from '@/components/Tappable';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { DRILL_SIZE, drillHref, type DomainSummary, type SkillSummary } from '@/lib/practice/mistakes';
import type { Subject } from '@/lib/practice/types';

// One topic (domain) of the Training Hall: its name, "SAT Math · N questions
// · M to repair", the percentage over a four-square meter, its subtopics, and
// the session that repairs it.

export const SUBJECT_NAME: Record<Subject, string> = { math: 'SAT Math', english: 'Reading & Writing' };

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Four squares: one per quarter of mastery reached, never fewer than one. */
function MasteryMeter({ value, clear }: { value: number; clear: boolean }) {
  const colors = useColors();
  const filled = Math.max(1, Math.min(4, Math.floor(value * 4)));
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: i < filled ? (clear ? colors.fillGood : colors.fillBad) : 'transparent', borderWidth: i < filled ? 0 : 1, borderColor: colors.lineStrong }} />
      ))}
    </View>
  );
}

export function DomainCard({ domain: d }: { domain: DomainSummary }) {
  const colors = useColors();
  const clear = d.repair === 0;
  const session = Math.min(DRILL_SIZE, d.repair);
  // A topic that is its own only subtopic has nothing more to list.
  const rows = d.skills.length > 1 || d.skills[0]?.skill.toLowerCase() !== d.domain.toLowerCase() ? d.skills : [];
  return (
    <Card padding={0}>
      <View accessible accessibilityLabel={`${d.domain}, ${SUBJECT_NAME[d.subject]}, ${pct(d.mastery)} mastered, ${clear ? 'all clear' : `${d.repair} to repair`}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
        <View style={{ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 }}>
          <Icon as={List} size={15} color={d.subject === 'math' ? colors.math : colors.english} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title3" style={{ color: colors.ink }}>
            {d.domain}
          </Text>
          <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
            {SUBJECT_NAME[d.subject]} · {d.seen} {d.seen === 1 ? 'question' : 'questions'} ·{' '}
            <Text variant="caption" style={{ color: clear ? colors.good : colors.accent }}>
              {clear ? 'all clear' : `${d.repair} to repair`}
            </Text>
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text variant="headline" style={{ color: clear ? colors.good : colors.accent, fontVariant: ['tabular-nums'] }}>
            {pct(d.mastery)}
          </Text>
          <MasteryMeter value={d.mastery} clear={clear} />
        </View>
      </View>

      {rows.map((s) => (
        <SkillRow key={s.skill} skill={s} />
      ))}

      <View style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.lineSoft }}>
        {clear ? (
          <>
            <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
              Nothing left to repair here
            </Text>
            <Chip label="All clear" tone="good" icon={CircleCheck} />
          </>
        ) : (
          <>
            <Text variant="caption" weight="medium" style={{ color: colors.ink3 }}>
              {session} {session === 1 ? 'question' : 'questions'} in session
            </Text>
            <Button label="Start session" variant="tonal" onPress={() => router.push(drillHref({ subject: d.subject, domain: d.domain }))} accessibilityHint={`Drills ${d.domain}`} />
          </>
        )}
      </View>
    </Card>
  );
}

// A subtopic: its name, the percentage and a small red count of questions to
// repair. With some to repair it opens a session on that subtopic alone.
function SkillRow({ skill: s }: { skill: SkillSummary }) {
  const colors = useColors();
  const n = s.repair.length;
  const label = `${s.skill}: ${pct(s.mastery)}, ${n ? `${n} to repair` : 'nothing to repair'}`;
  const body = (
    <>
      <Text variant="subhead" numberOfLines={1} style={{ flex: 1, color: colors.ink }}>
        {s.skill}
      </Text>
      <View style={{ width: 56, height: 3, borderRadius: 2, backgroundColor: colors.surface2, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round(s.mastery * 100)}%`, height: 3, backgroundColor: colors.primary }} />
      </View>
      <Text variant="caption" weight="medium" style={{ width: 38, textAlign: 'right', color: colors.ink3, fontVariant: ['tabular-nums'] }}>
        {pct(s.mastery)}
      </Text>
      <View style={{ minWidth: 22, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: n ? colors.badTint : 'transparent' }}>
        <Text variant="caption" style={{ color: n ? colors.bad : colors.ink3, fontVariant: ['tabular-nums'] }}>
          {n || '—'}
        </Text>
      </View>
    </>
  );
  const row = { minHeight: 44, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: colors.lineSoft };
  if (!n) {
    return (
      <View accessible accessibilityLabel={label} style={row}>
        {body}
      </View>
    );
  }
  return (
    <Tappable onPress={() => router.push(drillHref({ subject: s.subject, domain: s.domain, skill: s.skill }))} surfaceStyle={row} accessibilityRole="button" accessibilityLabel={`${label}. Start a session on it`}>
      {body}
    </Tappable>
  );
}
