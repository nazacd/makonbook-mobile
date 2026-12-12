import { ChevronLeft } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { NoteInput } from '@/components/support/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { CRITERIA, points, type Criterion, type RatingSheet, type SheetStudent } from '@/lib/api/rating';

import { ATTENDANCE, meanOf, scored, SUGGEST, uniformOf, WORDS, type Row } from './draft';
import { ScoreField } from './Score';
import { TaskSheet } from './TaskSheet';

/**
 * One student of the lesson, rated (the web's row of the sheet, stood up for a
 * phone): "All five" to set the row at once, the five things each with its own
 * score, the comment the student reads, and on to the next student, so a whole
 * class is rated without going back to the list. Nothing is sent from here:
 * the lesson's Save sends every complete row together.
 */
export function StudentSheet({
  sheet,
  index,
  row,
  removing,
  onIndex,
  onClose,
  onScore,
  onAll,
  onComment,
  onClear,
  onTakeBack,
}: {
  sheet: RatingSheet;
  index: number;
  row: Row;
  /** A rating is being taken back. */
  removing: boolean;
  onIndex: (i: number) => void;
  onClose: () => void;
  onScore: (s: SheetStudent, key: Criterion, value: number) => void;
  onAll: (s: SheetStudent, value: number) => void;
  onComment: (s: SheetStudent, text: string) => void;
  onClear: (s: SheetStudent) => void;
  onTakeBack: (s: SheetStudent) => void;
}) {
  const colors = useColors();
  const s = sheet.students[index]!;
  const last = index === sheet.students.length - 1;
  const att = s.attendance ? ATTENDANCE[s.attendance] : null;
  const mean = meanOf(row);
  const some = scored(row);
  const open = sheet.editable;
  return (
    <TaskSheet
      page={s.client_id}
      above={`${index + 1} of ${sheet.students.length}`}
      title={`${s.last_name} ${s.first_name}`}
      subtitle={s.month.rating != null ? `Month ${points(s.month.rating)} from ${s.month.ratings} ${s.month.ratings === 1 ? 'rating' : 'ratings'}` : 'No ratings this month'}
      onClose={onClose}
      maxHeight="92%"
      footer={
        <>
          {index > 0 && (
            <Pressable onPress={() => onIndex(index - 1)} accessibilityRole="button" accessibilityLabel="The student before" style={({ pressed }) => ({ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
              <Icon as={ChevronLeft} size={22} color={colors.ink} />
            </Pressable>
          )}
          <View style={{ flex: 1 }}>{last ? <Button label="Done" onPress={onClose} /> : <Button label="Next student" onPress={() => onIndex(index + 1)} />}</View>
        </>
      }>
      {(att || (s.due && !s.rating)) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {s.due && !s.rating && <Chip label={open ? 'Due' : 'Missed'} tone={open ? 'watch' : 'bad'} />}
          {att && <Chip label={att.label} tone={att.tone} />}
        </View>
      )}

      {open && (
        <View style={{ borderRadius: 14, backgroundColor: colors.surface2, padding: 12 }}>
          <ScoreField label="All five" name={`All five for ${s.first_name}`} value={uniformOf(row)} onChange={(v) => onAll(s, v)} />
        </View>
      )}

      {CRITERIA.map((c) => (
        <ScoreField
          key={c}
          label={WORDS[c].label}
          about={WORDS[c].about}
          name={`${WORDS[c].label} for ${s.first_name}`}
          value={row[c]}
          placeholder={open && c === 'attendance' && row.attendance == null && s.attendance ? SUGGEST[s.attendance] : undefined}
          disabled={!open}
          onChange={(v) => onScore(s, c, v)}
        />
      ))}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }} accessible accessibilityLabel={mean == null ? `Mean: ${some} of 5 scores so far` : `Mean ${points(mean)}`}>
        <View style={{ flex: 1 }}>
          <Text variant="headline" style={{ color: colors.ink }}>
            Mean
          </Text>
          {mean == null && some > 0 && (
            <Text variant="footnote" style={{ color: colors.watch }}>
              {some} of 5 scores: all five are needed before saving.
            </Text>
          )}
        </View>
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 24, lineHeight: 30, color: mean == null ? colors.ink3 : colors.ink, fontVariant: ['tabular-nums'] }}>
          {mean == null ? '–' : points(mean)}
        </Text>
      </View>

      {(open || !!row.comment) && (
        <View style={{ gap: 6 }}>
          <Text variant="caption" weight="bold" style={{ color: colors.ink2 }}>
            A comment the student reads
          </Text>
          <NoteInput label={`Comment for ${s.first_name}`} placeholder={`A few words ${s.first_name} will read (optional)`} value={row.comment} onChangeText={(text) => onComment(s, text)} maxLength={500} editable={open} />
        </View>
      )}

      {open && (some > 0 || !!s.rating) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginHorizontal: -14 }}>
          {some > 0 && <Button label="Clear the scores" variant="plain" onPress={() => onClear(s)} />}
          {!!s.rating && <Button label={`Take back ${s.first_name}’s rating`} variant="destructive" loading={removing} onPress={() => onTakeBack(s)} />}
        </View>
      )}
    </TaskSheet>
  );
}
