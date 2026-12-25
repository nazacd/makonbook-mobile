import { router } from 'expo-router';
import { ChevronRight, LifeBuoy } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { untilText } from '@/components/termExams/parts';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { needsLook, useBookings } from '@/lib/api/bookings';
import { firstNames } from '@/lib/bookings/slots';
import { useNow } from '@/lib/clock';

import { cancelledBy, problemWords } from './words';

/** On a teacher's Today: a booking of theirs that something happened to. Gone when nothing needs them. */
export function BookingToday() {
  const colors = useColors();
  const now = useNow();
  const look = useBookings().q.data?.coming.filter(needsLook) ?? [];
  if (look.length === 0) return null;
  const b = look[0]!;
  const title = look.length === 1 ? `Support: ${b.topic.name}` : `${look.length} support lessons need a look`;
  const text = look.length > 1 ? 'Something changed since you booked them' : b.problem ? problemWords(b.problem) : `Cancelled ${cancelledBy(b.cancelled_by, b)}. ${firstNames(b.students)} can get a new time`;
  return (
    <Card padding={14} onPress={() => router.push(look.length === 1 ? { pathname: '/support-bookings/[id]', params: { id: b.id } } : '/support-bookings')} accessibilityLabel={`${title}. ${text}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentTint }}>
          <Icon as={LifeBuoy} size={22} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title3" numberOfLines={2} style={{ color: colors.ink }}>
            {title}
          </Text>
          <Text variant="subhead" style={{ color: colors.ink2 }}>
            {text}
            {look.length === 1 ? ` (${untilText(b.starts_at, now).replace(/^(Tomorrow|Today|In)/, (w) => w.toLowerCase())}).` : '.'}
          </Text>
        </View>
        <Icon as={ChevronRight} size={18} color={colors.ink3} />
      </View>
    </Card>
  );
}
