import { Check, Minus, X } from 'lucide-react-native';
import { View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { KIND_LABEL, sittingName, type ExamRef, type Mark, type StudentExam } from '@/lib/api/termExams';
import { formatDate, schoolClock, schoolDate } from '@/lib/schedule';

// Pieces the term exams' screens share (the API's spec 35; the web's
// components/termExams/parts): how a sitting is named and when it is, a
// calendar leaf for its day, where a paper stands, and a paper's questions as
// tiles.

const DAY_MS = 86_400_000;

/** "Mid-term exam, Math retake". */
export const sittingTitle = (s: { exam: ExamRef; subject: 'english' | 'math'; retake: boolean }) => `${KIND_LABEL[s.exam.kind]}, ${sittingName(s)}`;

/** The room as the office wrote it; a bare number is "Room 7". */
export const roomText = (room: string) => (/^\d+$/.test(room.trim()) ? `Room ${room.trim()}` : room);

/** "Sat, 5 Dec, 09:00 to 10:10", in school time. */
export function sittingWhen(starts: string, ends: string): string {
  const s = Date.parse(starts);
  return `${formatDate(schoolDate(s))}, ${schoolClock(s)} to ${schoolClock(Date.parse(ends))}`;
}

/** "Today at 09:00", "Tomorrow at 09:00", "In 5 days", for a time to come. */
export function untilText(starts: string, now: number): string {
  const s = Date.parse(starts);
  const days = Math.round((Date.parse(`${schoolDate(s)}T00:00:00Z`) - Date.parse(`${schoolDate(now)}T00:00:00Z`)) / DAY_MS);
  if (days <= 0) return `Today at ${schoolClock(s)}`;
  if (days === 1) return `Tomorrow at ${schoolClock(s)}`;
  return `In ${days} days`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A calendar leaf: the month over the day's number. */
export function DateLeaf({ iso, muted = false }: { iso: string; /** A day that has passed. */ muted?: boolean }) {
  const colors = useColors();
  const d = new Date(`${schoolDate(Date.parse(iso))}T00:00:00Z`);
  return (
    <View aria-hidden style={{ width: 52, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignSelf: 'flex-start' }}>
      <View style={{ paddingVertical: 2, alignItems: 'center', backgroundColor: muted ? colors.surface2 : colors.primary }}>
        <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 14, letterSpacing: 0.4, color: muted ? colors.ink2 : colors.onPrimary }}>
          {MONTHS[d.getUTCMonth()]!.toUpperCase()}
        </Text>
      </View>
      <View style={{ paddingVertical: 4, alignItems: 'center' }}>
        <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 26, color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {d.getUTCDate()}
        </Text>
      </View>
    </View>
  );
}

/** Where a paper stands, as a chip. */
export function StateChip({ e }: { e: StudentExam }) {
  switch (e.state) {
    case 'upcoming':
      return <Chip label="Coming up" tone="info" />;
    case 'in_progress':
      return <Chip label="On now" tone="primary" />;
    case 'waiting':
      return <Chip label="Being checked" tone="watch" />;
    case 'absent':
      return <Chip label="Absent" />;
    case 'late':
      return <Chip label="Late" />;
    case 'annulled':
      return <Chip label="Annulled" tone="bad" />;
    default:
      return e.result ? <Chip label={`${e.result.correct} of ${e.result.total}`} tone={e.result.percent >= 80 ? 'good' : e.result.percent >= 60 ? 'primary' : 'watch'} /> : <Chip label="Published" />;
  }
}

const MARK_ICON = { right: Check, wrong: X, skipped: Minus };
export const MARK_LABEL: Record<Mark, string> = { right: 'Right', wrong: 'Wrong', skipped: 'Skipped' };

/** A paper's questions in order, each a tile coloured by its mark, with the counts under them. */
export function MarkGrid({ marks }: { marks: Mark[] }) {
  const colors = useColors();
  const tone = (m: Mark) => (m === 'right' ? { bg: colors.goodTint, fg: colors.good } : m === 'wrong' ? { bg: colors.badTint, fg: colors.bad } : { bg: colors.surface2, fg: colors.ink3 });
  const count = (m: Mark) => marks.filter((x) => x === m).length;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessible accessibilityLabel={`${marks.length} questions: ${count('right')} right, ${count('wrong')} wrong, ${count('skipped')} skipped`}>
        {marks.map((m, i) => {
          const t = tone(m);
          return (
            <View key={i} style={{ width: 46, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
              <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 14, lineHeight: 16, color: t.fg, fontVariant: ['tabular-nums'] }}>
                {i + 1}
              </Text>
              <Icon as={MARK_ICON[m]} size={12} strokeWidth={3} color={t.fg} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }} aria-hidden>
        {(['right', 'wrong', 'skipped'] as Mark[]).map((m) => (
          <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tone(m).fg }} />
            <Text variant="footnote" style={{ color: colors.ink2 }}>
              {MARK_LABEL[m]}
            </Text>
            <Text variant="footnote" weight="bold" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
              {count(m)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
