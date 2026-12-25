import { ChevronRight, CloudUpload } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { apiUrl } from '@/lib/api/client';
import { points } from '@/lib/api/rating';
import { WHY_NOT_DUE, type Rated } from '@/lib/rating/week';

import { fullName } from './words';

/** The whole group: who is still to rate, who is rated and how, and last, greyed, who needn't be and why. While the week is open a press opens the card. */
export function GroupList({ list, open, top, onStudent }: { list: Rated[]; open: boolean; top?: React.ReactNode; onStudent: (client: number) => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const waits = (s: Rated) => !s.rated && (s.due || s.not_due === 'not_required');
  const groups = [
    { title: open ? 'Still to rate' : 'Not rated', of: list.filter(waits) },
    { title: 'Rated', of: list.filter((s) => s.rated) },
    { title: 'Needn’t be rated', of: list.filter((s) => !s.rated && !waits(s)) },
  ].filter((g) => g.of.length > 0);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: insets.bottom + 24, gap: 16 }}>
      {top}
      {groups.map((g) => (
        <View key={g.title} style={{ gap: 8 }}>
          <Text variant="headline" accessibilityRole="header" style={{ color: colors.ink }}>
            {g.title}{' '}
            <Text variant="headline" style={{ color: colors.ink3 }}>
              {g.of.length}
            </Text>
          </Text>
          <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
            {g.of.map((s, i) => (
              <Row key={s.client_id} s={s} first={i === 0} open={open} onPress={() => onStudent(s.client_id)} />
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function Row({ s, first, open, onPress }: { s: Rated; first: boolean; open: boolean; onPress: () => void }) {
  const colors = useColors();
  const name = fullName(s);
  const idle = !s.due && s.not_due !== 'not_required' && !s.rated;
  const under = s.unsent ? 'Kept on this phone, to send' : s.rated ? (s.scores ? s.comment || null : 'From this week’s lessons') : idle && s.not_due ? WHY_NOT_DUE[s.not_due] : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={!open}
      accessibilityRole={open ? 'button' : undefined}
      accessibilityLabel={`${name}. ${s.rated && s.grade != null ? `${points(s.grade)} of 5` : idle ? '' : 'Not rated'}${under ? `. ${under}` : ''}`}
      accessibilityHint={open ? 'Opens the scores' : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
      <View style={{ opacity: idle ? 0.5 : 1 }}>
        <Avatar kind="student" firstName={s.first_name} lastName={s.last_name} id={s.client_id} size={38} photoUrl={apiUrl(s.photo_url)} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="callout" weight="semiBold" numberOfLines={1} style={{ color: idle ? colors.ink3 : colors.ink }}>
          {name}
        </Text>
        {under && (
          <Text variant="caption" numberOfLines={1} style={{ color: colors.ink3 }}>
            {under}
          </Text>
        )}
      </View>
      {s.unsent && <Icon as={CloudUpload} size={16} color={colors.ink3} />}
      {s.rated && s.grade != null ? (
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 18, lineHeight: 24, color: colors.ink, fontVariant: ['tabular-nums'] }}>
          {points(s.grade)}
        </Text>
      ) : (
        !idle && <Chip label="Missing" tone="watch" />
      )}
      {open && <Icon as={ChevronRight} size={16} color={colors.ink3} />}
    </Pressable>
  );
}
