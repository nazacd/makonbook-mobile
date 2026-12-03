import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { ShieldMark } from '@/components/brand/Logo';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { fonts } from '@/design/typography';
import { useNotifications } from '@/lib/api/assignments';
import { apiUrl } from '@/lib/api/client';
import type { Profile } from '@/lib/api/types';

// The top of Home and Today: the mark and the name, the bell (students: new
// work from their teachers) and the person's picture, which opens their tab.
export function HomeHeader({ profile, screen }: { profile: Profile; /** Read after the name by screen readers: "Home", "Today". */ screen: string }) {
  const colors = useColors();
  const student = profile.kind === 'student';
  const unread = useNotifications(student).data?.unread ?? 0;
  return (
    <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityRole="header" accessible accessibilityLabel={`SATMAKON, ${screen}`}>
        <ShieldMark size={30} />
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.extraBold, fontSize: 19, letterSpacing: -0.5, color: colors.accent }}>
          SATMAKON
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {student && (
          <Pressable
            onPress={() => router.push('/notifications')}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
            style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
            <Icon as={Bell} size={22} color={colors.ink2} />
            {unread > 0 && (
              <View
                style={{
                  position: 'absolute',
                  top: 5,
                  right: 4,
                  minWidth: 18,
                  height: 18,
                  paddingHorizontal: 4,
                  borderRadius: 9,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.primary,
                  borderWidth: 2,
                  borderColor: colors.bg,
                }}>
                <Text allowFontScaling={false} style={{ fontFamily: fonts.extraBold, fontSize: 10, lineHeight: 13, color: colors.onPrimary, fontVariant: ['tabular-nums'] }}>
                  {unread > 9 ? '9+' : unread}
                </Text>
              </View>
            )}
          </Pressable>
        )}
        <Pressable onPress={() => router.navigate('/profile')} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${profile.first_name} ${profile.last_name}, profile`}>
          <Avatar kind={profile.kind} firstName={profile.first_name} lastName={profile.last_name} id={profile.id} photoUrl={apiUrl(profile.photo_url)} />
        </Pressable>
      </View>
    </View>
  );
}
