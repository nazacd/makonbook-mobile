import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Star, Users } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';
import { useParent } from '@/lib/parent/session';

const KEY = '@makonbook/parent/intro-seen';
const queryKey = ['parent-intro-seen'];

/** Whether the three lines were read on this phone; undefined while it isn't known. */
export const useIntroSeen = () => useQuery({ queryKey, staleTime: Infinity, queryFn: async () => (await AsyncStorage.getItem(KEY).catch(() => '1')) != null }).data;

/** The first time a parent opens the app: what is where, in three lines. It stands on Home until "Tushunarli" is pressed, then never again. */
export function Intro() {
  const colors = useColors();
  const { t } = useParent();
  const queryClient = useQueryClient();
  const seen = useIntroSeen();
  if (seen !== false) return null;
  const done = () => {
    queryClient.setQueryData(queryKey, true);
    AsyncStorage.setItem(KEY, '1').catch(() => {});
  };
  return (
    <View style={{ borderRadius: 20, backgroundColor: colors.accentTint, padding: 18, gap: 14 }}>
      <Text variant="title2" accessibilityRole="header" style={{ color: colors.ink }}>
        {t.introTitle}
      </Text>
      {(
        [
          [Star, t.introGrades],
          [BookOpen, t.introDiary],
          [Users, t.introTeachers],
        ] as const
      ).map(([icon, text]) => (
        <View key={text} style={{ flexDirection: 'row', gap: 12 }}>
          <Icon as={icon} size={24} color={colors.accent} />
          <Text variant="body" style={{ flex: 1, color: colors.ink }}>
            {text}
          </Text>
        </View>
      ))}
      <Button label={t.introOk} onPress={done} />
    </View>
  );
}
