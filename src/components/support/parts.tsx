import { Star } from 'lucide-react-native';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { apiUrl } from '@/lib/api/client';
import { SUBJECT_LABEL, WEEKDAYS_SHORT, type Subject, type SupportWindow } from '@/lib/api/support';
import { formatDate, schoolClock, schoolDate } from '@/lib/schedule';

// Pieces the support lessons' screens share (the API's spec 36; the web's
// components/support/parts): a person's face from a name, the weekly hours in
// words, stars, and a note field.

/** A support teacher or student by their one-string name. */
export function Face({ id, name, photo, size = 44, kind = 'teacher' }: { id: number; name: string; photo?: string | null; size?: number; kind?: 'teacher' | 'student' }) {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  return <Avatar kind={kind} firstName={first} lastName={rest.join(' ')} id={id} size={size} photoUrl={apiUrl(photo ?? null)} />;
}

export function SubjectChips({ subjects }: { subjects: Subject[] }) {
  return (
    <>
      {subjects.map((s) => (
        <Chip key={s} label={SUBJECT_LABEL[s]} tone={s} />
      ))}
    </>
  );
}

/** "Mon and Wed 15:00 to 18:00, Sat 10:00 to 13:00": days with the same hours together. */
export function hoursText(hours: SupportWindow[]): string {
  const byTime = new Map<string, number[]>();
  for (const w of [...hours].sort((a, b) => a.weekday - b.weekday || a.starts.localeCompare(b.starts))) {
    const k = `${w.starts} to ${w.ends}`;
    byTime.set(k, [...(byTime.get(k) ?? []), w.weekday]);
  }
  return [...byTime]
    .map(([time, days]) => {
      const names = [...new Set(days)].map((d) => WEEKDAYS_SHORT[d - 1]!);
      const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
      return `${list} ${time}`;
    })
    .join(', ');
}

/** "Mon, 7 Dec, 13:00" at the school. */
export function schoolWhen(iso: string): string {
  const t = Date.parse(iso);
  return `${formatDate(schoolDate(t))}, ${schoolClock(t)}`;
}

/** Stars out of five, read only. */
export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessible accessibilityRole="image" accessibilityLabel={`${value} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} as={Star} size={size} color={i <= Math.round(value) ? colors.fillWatch : colors.lineStrong} fill={i <= Math.round(value) ? colors.fillWatch : 'none'} />
      ))}
    </View>
  );
}

const STAR_WORDS = ['', 'Not helpful', 'A little helpful', 'Helpful', 'Very helpful', 'Just what I needed'];

/** Five stars to choose from, with a word for the one chosen. */
export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row' }} accessibilityRole="radiogroup" accessibilityLabel="Rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable key={i} onPress={() => onChange(i)} accessibilityRole="radio" accessibilityState={{ checked: value === i }} accessibilityLabel={`${i} of 5: ${STAR_WORDS[i]}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon as={Star} size={26} color={i <= value ? colors.fillWatch : colors.lineStrong} fill={i <= value ? colors.fillWatch : 'none'} />
          </Pressable>
        ))}
      </View>
      <Text variant="footnote" style={{ color: colors.ink2, minHeight: 18 }}>
        {STAR_WORDS[value] ?? ''}
      </Text>
    </View>
  );
}

/** A few lines of free text: a note, a reason, what you think. */
export function NoteInput({ label, ...props }: { label: string } & Omit<TextInputProps, 'style' | 'multiline' | 'placeholderTextColor'>) {
  const colors = useColors();
  return (
    <TextInput
      {...props}
      multiline
      accessibilityLabel={label}
      placeholderTextColor={colors.ink3}
      textAlignVertical="top"
      style={{ minHeight: 76, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink, fontFamily: fonts.medium, fontSize: 16, lineHeight: 22 }}
    />
  );
}
