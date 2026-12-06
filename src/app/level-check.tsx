import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { LEVEL_CHECK_SUBJECTS, LevelCheckCard } from '@/components/assessment/LevelCheckCard';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

// The Level Check's way in: a card per subject in its colour, with its
// picture, what it covers and its size; the privacy line at the bottom. The
// test recommends a starting class and is taken on this phone, offline.
export default function LevelCheckScreen() {
  const colors = useColors();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ flexGrow: 1, gap: 14, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}>
      <Text variant="body" style={{ color: colors.ink2 }}>
        Choose a subject. At the end the test recommends a class to start in.
      </Text>

      {LEVEL_CHECK_SUBJECTS.map((s) => (
        <LevelCheckCard key={s.subject} subject={s} onPress={() => router.push({ pathname: '/placement/[subject]/instructions', params: { subject: s.subject } })} />
      ))}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 20 }}>
        <Icon as={ShieldCheck} size={16} color={colors.ink3} />
        <Text variant="footnote" style={{ flex: 1, color: colors.ink3 }}>
          Nothing is saved or sent anywhere.
        </Text>
      </View>
    </ScrollView>
  );
}
