import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowRight, Calculator, Clock, ListOrdered, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { art } from '@/design/assets';
import { useColors, type Hue } from '@/design/colors';
import type { PlacementSubject } from '@/lib/types';

const SUBJECTS: { subject: PlacementSubject; label: string; line: string; hue: Hue; picture: keyof typeof art; calculator: boolean }[] = [
  { subject: 'math', label: 'Math', line: 'Algebra, functions, geometry and data', hue: 'math', picture: 'levelcheckMath', calculator: true },
  { subject: 'english', label: 'English', line: 'Grammar, vocabulary and reading', hue: 'english', picture: 'levelcheckEnglish', calculator: false },
];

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

      {SUBJECTS.map(({ subject, label, line, hue, picture, calculator }) => (
        <Card key={subject} tint={hue} onPress={() => router.push({ pathname: '/placement/[subject]/instructions', params: { subject } })} accessibilityLabel={`${label} Level Check. 50 questions, 60 minutes${calculator ? ', with a calculator' : ''}`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text variant="micro" style={{ color: colors[hue] }}>
                Level Check
              </Text>
              <Text variant="largeTitle" style={{ color: colors.ink }}>
                {label}
              </Text>
              <Text variant="subhead" style={{ color: colors.ink2, marginTop: 2 }}>
                {line}
              </Text>
            </View>
            <Image source={art[picture]} style={{ width: 96, height: 96 }} contentFit="contain" aria-hidden />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
              <Bit icon={ListOrdered} text="50 questions" />
              <Bit icon={Clock} text="60 min" />
              {calculator && <Bit icon={Calculator} text="Calculator" />}
            </View>
            <Icon as={ArrowRight} size={18} color={colors.ink2} />
          </View>
        </Card>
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

function Bit({ icon, text }: { icon: LucideIcon; text: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon as={icon} size={15} color={colors.ink2} />
      <Text variant="subhead" style={{ color: colors.ink2, fontVariant: ['tabular-nums'] }}>
        {text}
      </Text>
    </View>
  );
}
