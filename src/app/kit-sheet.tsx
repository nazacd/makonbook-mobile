import { router } from 'expo-router';
import { BookOpen, Calculator, Clock } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { ListRow } from '@/components/ListRow';
import { SheetHeader } from '@/components/SheetHeader';
import { Text } from '@/components/Text';
import { useColors } from '@/design/colors';

// The design kit's sheet: how a short side task opens over a screen. Only in
// development builds.
export default function KitSheet() {
  const colors = useColors();
  return (
    <View style={{ flex: 1 }}>
      <SheetHeader title="Choose sections" onClose={() => router.back()} />
      <View style={{ paddingHorizontal: 8 }}>
        <ListRow icon={BookOpen} label="Reading and Writing" value="64 min" onPress={() => {}} />
        <ListRow icon={Calculator} label="Math" value="70 min" separator onPress={() => {}} />
        <ListRow icon={Clock} label="Full test" subtitle="Both sections, with a break" separator onPress={() => {}} />
      </View>
      <View style={{ padding: 16, gap: 10 }}>
        <Text variant="footnote" style={{ color: colors.ink3 }}>
          Drag the sheet up, or down to close it.
        </Text>
        <Button label="Start" onPress={() => router.back()} />
      </View>
    </View>
  );
}
