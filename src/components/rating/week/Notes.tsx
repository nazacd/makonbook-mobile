import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { usePerson } from '@/lib/practice/hooks';
import { dismissNotes, type Note } from '@/lib/rating/queue';
import type { WeekSheet } from '@/lib/rating/types';

import { fullName, noteWords } from './words';

/** Ratings that didn't end as meant (rated by someone else since, too late): said kindly, and gone for good with OK. */
export function RatingNotes({ notes }: { notes: Note[] }) {
  const colors = useColors();
  const person = usePerson();
  const queryClient = useQueryClient();
  if (notes.length === 0) return null;
  const nameOf = (n: Note) => {
    const s = queryClient.getQueryData<WeekSheet>(['rating', person, 'week-sheet', n.group, n.week])?.students.find((x) => x.client_id === n.client);
    return s ? fullName(s) : 'One student';
  };
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, backgroundColor: colors.watchTint, paddingLeft: 14, paddingRight: 4, paddingVertical: 6 }}>
      <View style={{ flex: 1, gap: 4, paddingVertical: 4 }}>
        {notes.slice(0, 3).map((n) => (
          <Text key={n.id} variant="footnote" style={{ color: colors.ink }}>
            {noteWords(n, nameOf(n))}
          </Text>
        ))}
        {notes.length > 3 && (
          <Text variant="footnote" style={{ color: colors.ink2 }}>
            And {notes.length - 3} more.
          </Text>
        )}
      </View>
      <Button label="OK" variant="plain" onPress={() => dismissNotes(person)} accessibilityHint="Hides this" />
    </View>
  );
}
