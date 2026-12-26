import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import * as haptics from '@/design/haptics';
import { busyOf, maybeOf } from '@/lib/bookings/slots';
import type { Slot } from '@/lib/bookings/types';
import { useNow } from '@/lib/clock';
import { addDays, formatDate, schoolClock, schoolDate } from '@/lib/schedule';

const dayOf = (s: Slot) => schoolDate(Date.parse(s.starts_at));

/** The free times: a day, then its times. One that somebody can't make is there too, quieter and dashed; who and why is said under it by the screen. */
export function SlotPicker({ slots, ids, value, onChange }: { slots: Slot[]; /** The students it is for. */ ids: number[]; value: Slot | null; onChange: (s: Slot) => void }) {
  const colors = useColors();
  const now = useNow();
  const [picked, setPicked] = useState<string | null>(null);
  const byTime = [...slots].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const days = [...new Set(byTime.map(dayOf))];
  const day = picked && days.includes(picked) ? picked : value && days.includes(dayOf(value)) ? dayOf(value) : days[0];
  const today = schoolDate(now);
  const label = (d: string) => (d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : formatDate(d));
  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {days.map((d) => (
          <Chip key={d} label={label(d)} selected={d === day} onPress={() => setPicked(d)} />
        ))}
      </ScrollView>
      <View accessibilityRole="radiogroup" accessibilityLabel="The time" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {byTime
          .filter((s) => dayOf(s) === day)
          .map((s) => {
            const on = s.starts_at === value?.starts_at;
            const busy = busyOf(s, ids).length;
            const maybe = busy ? 0 : maybeOf(s, ids).length;
            const time = schoolClock(Date.parse(s.starts_at));
            return (
              <Pressable
                key={s.starts_at}
                onPress={() => {
                  haptics.selection();
                  onChange(s);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${time}${busy ? `, ${busy === 1 ? 'one student is' : `${busy} students are`} busy` : maybe ? `, ${maybe === 1 ? 'one student' : `${maybe} students`} may have a lesson` : ''}`}
                style={{ minWidth: 72, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: on ? 2 : 1, borderStyle: busy && !on ? 'dashed' : 'solid', borderColor: on ? colors.accent : colors.lineStrong, backgroundColor: on ? colors.accentTint : 'transparent', paddingHorizontal: 10 }}>
                <Text variant="subhead" weight="bold" style={{ color: on ? colors.accent : busy ? colors.ink3 : colors.ink, fontVariant: ['tabular-nums'] }}>
                  {time}
                </Text>
                {busy + maybe > 0 && (
                  <Text variant="micro" style={{ color: colors.ink3, textTransform: 'none', letterSpacing: 0 }}>
                    {busy ? `${busy} busy` : `${maybe} maybe`}
                  </Text>
                )}
              </Pressable>
            );
          })}
      </View>
    </View>
  );
}
